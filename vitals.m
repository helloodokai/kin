// how the Mac itself is, for kin when it is asked ("how much battery have I got", "what is slowing it down") and for an app
// kin makes that shows it: battery, space, memory, what is busy, network, sound, screens. It only reads, asks macOS for
// nothing it would have to ask the person for, and opens nothing on their screen. Part of kin-read (kin-read --mac).
#import <Cocoa/Cocoa.h>
#import <CoreAudio/CoreAudio.h>
#import <CoreWLAN/CoreWLAN.h>
#import <IOKit/ps/IOPowerSources.h>
#import <IOKit/ps/IOPSKeys.h>
#import <SystemConfiguration/SystemConfiguration.h>
#import <dlfcn.h>
#import <libproc.h>
#import <mach/mach.h>
#import <sys/sysctl.h>

static const NSUInteger BUSIEST = 8;
static double tenths(double n) { return round(n * 10) / 10; }
static double gb(double bytes) { return tenths(bytes / 1e9); }

static NSString *named(const char *what) {
    size_t n = 0;
    if (sysctlbyname(what, NULL, &n, NULL, 0) || !n) return @"";
    NSMutableData *d = [NSMutableData dataWithLength:n];
    sysctlbyname(what, d.mutableBytes, &n, NULL, 0);
    return @((const char *)d.bytes) ?: @"";
}

static NSDictionary *battery(void) {
    id blob = CFBridgingRelease(IOPSCopyPowerSourcesInfo());
    for (id one in (NSArray *)CFBridgingRelease(IOPSCopyPowerSourcesList((__bridge CFTypeRef)blob))) {
        NSDictionary *is = (__bridge NSDictionary *)IOPSGetPowerSourceDescription((__bridge CFTypeRef)blob, (__bridge CFTypeRef)one);
        if (![is[@kIOPSTypeKey] isEqual:@kIOPSInternalBatteryType]) continue;
        BOOL plugged = [is[@kIOPSPowerSourceStateKey] isEqual:@kIOPSACPowerValue], charging = [is[@kIOPSIsChargingKey] boolValue];
        NSMutableDictionary *out = [@{ @"percent": is[@kIOPSCurrentCapacityKey] ?: @0, @"plugged_in": @(plugged), @"charging": @(charging) } mutableCopy];
        // macOS says -1 while it is still working the time out, and 0 for the one that does not hold now
        NSInteger left = [is[@kIOPSTimeToEmptyKey] integerValue], full = [is[@kIOPSTimeToFullChargeKey] integerValue];
        if (!plugged && left > 0) out[@"minutes_left"] = @(left);
        if (charging && full > 0) out[@"minutes_to_full"] = @(full);
        return out;
    }
    return @{ @"none": @YES };
}

static NSArray *disks(void) {
    NSMutableArray *out = [NSMutableArray array];
    NSArray *keys = @[NSURLVolumeNameKey, NSURLVolumeTotalCapacityKey, NSURLVolumeAvailableCapacityForImportantUsageKey, NSURLVolumeAvailableCapacityKey];
    for (NSURL *u in [NSFileManager.defaultManager mountedVolumeURLsIncludingResourceValuesForKeys:keys options:NSVolumeEnumerationSkipHiddenVolumes]) {
        NSDictionary *is = [u resourceValuesForKeys:keys error:nil];
        // the first counts what macOS would clear to make room, as Finder does; other disks only have the second
        double free = [is[NSURLVolumeAvailableCapacityForImportantUsageKey] doubleValue] ?: [is[NSURLVolumeAvailableCapacityKey] doubleValue];
        if ([is[NSURLVolumeTotalCapacityKey] doubleValue] > 0)
            [out addObject:@{ @"name": is[NSURLVolumeNameKey] ?: u.lastPathComponent, @"free_gb": @(gb(free)), @"total_gb": @(gb([is[NSURLVolumeTotalCapacityKey] doubleValue])) }];
    }
    return out;
}

static NSDictionary *memory(void) {
    vm_statistics64_data_t v = {0};
    mach_msg_type_number_t n = HOST_VM_INFO64_COUNT;
    host_statistics64(mach_host_self(), HOST_VM_INFO64, (host_info64_t)&v, &n);
    double used = ((double)v.internal_page_count - v.purgeable_count + v.wire_count + v.compressor_page_count) * vm_kernel_page_size;
    int level = 1; size_t size = sizeof level;
    sysctlbyname("kern.memorystatus_vm_pressure_level", &level, &size, NULL, 0);
    struct xsw_usage swap = {0}; size = sizeof swap;
    sysctlbyname("vm.swapusage", &swap, &size, NULL, 0);
    return @{ @"used_gb": @(tenths(used / 1073741824)), @"total_gb": @(NSProcessInfo.processInfo.physicalMemory / 1073741824),
              @"pressure": level >= 4 ? @"critical" : level >= 2 ? @"high" : @"normal", @"swap_gb": @(tenths(swap.xsu_used / 1073741824.0)) };
}

// how much of the whole processor is in use, over a third of a second
static double processor(void) {
    host_cpu_load_info_data_t a, b;
    mach_msg_type_number_t n = HOST_CPU_LOAD_INFO_COUNT;
    host_statistics(mach_host_self(), HOST_CPU_LOAD_INFO, (host_info_t)&a, &n);
    usleep(330000);
    n = HOST_CPU_LOAD_INFO_COUNT;
    host_statistics(mach_host_self(), HOST_CPU_LOAD_INFO, (host_info_t)&b, &n);
    double all = 0, idle = b.cpu_ticks[CPU_STATE_IDLE] - a.cpu_ticks[CPU_STATE_IDLE];
    for (int i = 0; i < CPU_STATE_MAX; i++) all += b.cpu_ticks[i] - a.cpu_ticks[i];
    return all > 0 ? round(100 * (1 - idle / all)) : 0;
}

// what is running, each app with its helpers counted as one: the few using most of the processor, and most memory
static NSString *appOf(NSString *path) {
    for (NSString *part in path.pathComponents) if ([part.pathExtension isEqual:@"app"]) return part.stringByDeletingPathExtension;
    return nil;
}
static NSDictionary *busy(void) {
    // Activity Monitor's own way to tell; macOS has it but no header does, so it is looked up and may be missing
    pid_t (*answers)(pid_t) = (pid_t (*)(pid_t))dlsym(RTLD_DEFAULT, "responsibility_get_pid_responsible_for_pid");
    NSTask *ps = [NSTask new];
    ps.executableURL = [NSURL fileURLWithPath:@"/bin/ps"];
    ps.arguments = @[@"-Axo", @"pcpu=,rss=,pid=,comm="];
    NSPipe *said = [NSPipe pipe];
    ps.standardOutput = said;
    if (![ps launchAndReturnError:nil]) return @{};
    NSString *all = [[NSString alloc] initWithData:[said.fileHandleForReading readDataToEndOfFile] encoding:NSUTF8StringEncoding];
    NSMutableDictionary<NSString *, NSMutableArray *> *by = [NSMutableDictionary dictionary];
    for (NSString *line in [all componentsSeparatedByString:@"\n"]) {
        NSScanner *s = [NSScanner scannerWithString:line];
        double cpu = 0, kb = 0; int pid = 0;
        if (![s scanDouble:&cpu] || ![s scanDouble:&kb] || ![s scanInt:&pid]) continue;
        NSString *path = [[line substringFromIndex:s.scanLocation] stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet];
        // a helper that is no part of the app it works for (a web page's, say) is counted as that app's
        char its[PROC_PIDPATHINFO_MAXSIZE];
        int whose = answers ? answers(pid) : 0;
        NSString *name = appOf(path) ?: (whose > 0 && proc_pidpath(whose, its, sizeof its) > 0 ? appOf(@(its)) : nil) ?: path.lastPathComponent;
        if (!name.length) continue;
        NSMutableArray *was = by[name] ?: (by[name] = [@[@0, @0] mutableCopy]);
        was[0] = @([was[0] doubleValue] + cpu); was[1] = @([was[1] doubleValue] + kb);
    }
    double cores = NSProcessInfo.processInfo.activeProcessorCount;
    NSArray *(^most)(int) = ^(int at) {
        NSArray *names = [by.allKeys sortedArrayUsingComparator:^(NSString *a, NSString *b) { return [by[b][at] compare:by[a][at]]; }];
        NSMutableArray *out = [NSMutableArray array];
        for (NSString *name in [names subarrayWithRange:NSMakeRange(0, MIN(BUSIEST, names.count))])
            [out addObject:at ? @{ @"name": name, @"memory_gb": @(tenths([by[name][1] doubleValue] / 1048576)) } : @{ @"name": name, @"percent": @(tenths([by[name][0] doubleValue] / cores)) }];
        return out;
    };
    return @{ @"by_processor": most(0), @"by_memory": most(1) };
}

static NSDictionary *network(void) {
    NSDictionary *is = CFBridgingRelease(SCDynamicStoreCopyValue(NULL, CFSTR("State:/Network/Global/IPv4")));
    NSString *by = is[@"PrimaryInterface"], *kind = @"";
    for (id one in (NSArray *)CFBridgingRelease(SCNetworkInterfaceCopyAll()))
        if ([(__bridge NSString *)SCNetworkInterfaceGetBSDName((__bridge SCNetworkInterfaceRef)one) isEqual:by]) kind = (__bridge NSString *)SCNetworkInterfaceGetLocalizedDisplayName((__bridge SCNetworkInterfaceRef)one) ?: @"";
    NSMutableDictionary *out = [@{ @"online": @((BOOL)(by != nil)), @"by": kind } mutableCopy];
    CWInterface *wifi = CWWiFiClient.sharedWiFiClient.interface;
    if (!wifi) return out;
    out[@"wifi_on"] = @(wifi.powerOn);
    if (wifi.powerOn && wifi.rssiValue) {
        // macOS gives the network's name only to an app that may know where the person is
        out[@"wifi_name"] = wifi.ssid ?: @"not given: macOS tells it only to an app allowed to know where they are (System Settings, Privacy & Security, Location Services)";
        out[@"wifi_signal"] = wifi.rssiValue > -60 ? @"strong" : wifi.rssiValue > -72 ? @"fair" : @"weak";
        out[@"wifi_mbps"] = @(round(wifi.transmitRate));
    }
    return out;
}

static NSDictionary *sound(void) {
    AudioObjectPropertyAddress at = { kAudioHardwarePropertyDefaultOutputDevice, kAudioObjectPropertyScopeGlobal, kAudioObjectPropertyElementMain };
    AudioDeviceID to = 0; UInt32 n = sizeof to;
    if (AudioObjectGetPropertyData(kAudioObjectSystemObject, &at, 0, NULL, &n, &to) || !to) return @{};
    NSMutableDictionary *out = [NSMutableDictionary dictionary];
    CFStringRef name = NULL; n = sizeof name; at.mSelector = kAudioObjectPropertyName;
    if (!AudioObjectGetPropertyData(to, &at, 0, NULL, &n, &name) && name) out[@"output"] = CFBridgingRelease(name);
    Float32 loud = 0; n = sizeof loud; at.mScope = kAudioDevicePropertyScopeOutput; at.mSelector = kAudioDevicePropertyVolumeScalar;
    OSStatus no = AudioObjectGetPropertyData(to, &at, 0, NULL, &n, &loud);
    if (no) { at.mElement = 1; n = sizeof loud; no = AudioObjectGetPropertyData(to, &at, 0, NULL, &n, &loud); }   // many have one for each side
    if (!no) out[@"volume_percent"] = @(round(loud * 100));
    UInt32 mute = 0; n = sizeof mute; at.mElement = kAudioObjectPropertyElementMain; at.mSelector = kAudioDevicePropertyMute;
    if (!AudioObjectGetPropertyData(to, &at, 0, NULL, &n, &mute)) out[@"muted"] = @((BOOL)(mute != 0));
    return out;
}

NSDictionary *vitals(void) {
    struct timeval on = {0}; size_t size = sizeof on;
    sysctlbyname("kern.boottime", &on, &size, NULL, 0);
    NSMutableArray *screens = [NSMutableArray array], *open = [NSMutableArray array];
    for (NSScreen *s in NSScreen.screens) [screens addObject:[NSString stringWithFormat:@"%@, %.0f by %.0f", s.localizedName, s.frame.size.width, s.frame.size.height]];
    for (NSRunningApplication *app in NSWorkspace.sharedWorkspace.runningApplications)
        if (app.activationPolicy == NSApplicationActivationPolicyRegular && app.localizedName) [open addObject:app.localizedName];
    NSProcessInfo *mac = NSProcessInfo.processInfo;
    NSArray *heat = @[@"normal", @"warm", @"hot, and slowed to cool", @"very hot, and slowed a lot"];
    return @{
        @"mac": @{ @"model": named("hw.model"), @"chip": named("machdep.cpu.brand_string"), @"macos": [mac.operatingSystemVersionString stringByReplacingOccurrencesOfString:@"Version " withString:@""],
                   @"on_for_minutes": @((NSInteger)(NSDate.date.timeIntervalSince1970 - on.tv_sec) / 60), @"heat": heat[MIN((NSUInteger)mac.thermalState, 3)], @"low_power_mode": @(mac.lowPowerModeEnabled),
                   @"dark": @([[NSUserDefaults.standardUserDefaults stringForKey:@"AppleInterfaceStyle"] isEqual:@"Dark"]) },
        @"battery": battery(), @"disks": disks(), @"memory": memory(), @"processor_percent": @(processor()), @"busiest": busy(),
        @"network": network(), @"sound": sound(), @"screens": screens, @"open_apps": open,
    };
}
