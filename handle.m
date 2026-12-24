// what kin does to the Mac itself when it is asked ("turn on dark mode", "quit Notes", "what did I copy"): how it looks and
// sounds, which apps are running, the clipboard, their Shortcuts, the Trash. Each says what it did and how it was before, so
// kin can tell them and put it back. kin asks them first where that is due (ADR 0064); nothing here is ever taken from the
// web or a page. Part of kin-read.
#import <Cocoa/Cocoa.h>
#import <AudioToolbox/AudioToolbox.h>
#import <CoreAudio/CoreAudio.h>
#import <dlfcn.h>
#import "handle.h"

// a Shortcut may go on longer than kin waits for it: it is left running, and said so
static const NSTimeInterval SHORTCUT = 12, LEAVING = 4;
static const NSUInteger COPIED = 12000;

static NSDictionary *problem(NSString *what) { return @{ @"problem": what }; }

// ---- how it looks ----

static BOOL isDark(void) {
    return [[[NSUserDefaults alloc] initWithSuiteName:NSGlobalDomain] stringForKey:@"AppleInterfaceStyle"] != nil;
}
static NSDictionary *dark(BOOL on) {
    BOOL was = isDark();
    void (*set)(bool) = dlsym(dlopen("/System/Library/PrivateFrameworks/SkyLight.framework/SkyLight", RTLD_LAZY), "SLSSetAppearanceThemeLegacy");
    if (!set) return problem(@"this macOS has no way for me to change it: it is in System Settings, Appearance");
    if (was != on) set(on);
    for (int i = 0; i < 20 && isDark() != on; i++) usleep(50000);
    if (isDark() != on) return problem(@"it did not change: it is in System Settings, Appearance");
    return @{ @"now": on ? @"dark" : @"light", @"was": was ? @"dark" : @"light" };
}

// "40" is 40; "+10" and "-10" are from what it is now; NAN when it is no number
static double wanted(NSString *to, double now) {
    NSString *t = [to stringByTrimmingCharactersInSet:[NSCharacterSet characterSetWithCharactersInString:@" %"]];
    double n = 0;
    NSScanner *scan = [NSScanner scannerWithString:t];
    if (![scan scanDouble:&n] || !scan.atEnd) return NAN;
    return MAX(0, MIN(100, [t hasPrefix:@"+"] || [t hasPrefix:@"-"] ? now + n : n));
}

static NSDictionary *brightness(NSString *to) {
    void *kit = dlopen("/System/Library/PrivateFrameworks/DisplayServices.framework/DisplayServices", RTLD_LAZY);
    int (*get)(CGDirectDisplayID, float *) = dlsym(kit, "DisplayServicesGetBrightness");
    int (*set)(CGDirectDisplayID, float) = dlsym(kit, "DisplayServicesSetBrightness");
    CGDirectDisplayID all[16];
    uint32_t n = 0;
    CGGetActiveDisplayList(16, all, &n);
    NSMutableArray *others = [NSMutableArray array];
    NSDictionary *did = nil;
    for (uint32_t i = 0; i < n; i++) {
        float was = 0;
        if (!get || !set || get(all[i], &was)) {
            for (NSScreen *s in NSScreen.screens) if ([s.deviceDescription[@"NSScreenNumber"] unsignedIntValue] == all[i]) [others addObject:s.localizedName];
            continue;
        }
        double go = wanted(to, was * 100);
        if (isnan(go)) return problem(@"brightness needs to: 0 to 100, or +10 or -10");
        set(all[i], (float)(go / 100));
        did = @{ @"now": @(round(go)), @"was": @(round(was * 100)) };
    }
    if (!did) return problem(others.count ? [NSString stringWithFormat:@"%@ can only be dimmed with its own buttons", [others componentsJoinedByString:@" and "]] : @"no screen here lets me change it");
    if (!others.count) return did;
    NSMutableDictionary *with = [did mutableCopy];
    with[@"not"] = others;
    return with;
}

// ---- how it sounds ----

static AudioDeviceID speakers(void) {
    AudioDeviceID d = kAudioObjectUnknown;
    UInt32 size = sizeof d;
    AudioObjectPropertyAddress at = { kAudioHardwarePropertyDefaultOutputDevice, kAudioObjectPropertyScopeGlobal, kAudioObjectPropertyElementMain };
    AudioObjectGetPropertyData(kAudioObjectSystemObject, &at, 0, NULL, &size, &d);
    return d;
}
static NSDictionary *volume(NSString *to) {
    AudioObjectPropertyAddress at = { kAudioHardwareServiceDeviceProperty_VirtualMainVolume, kAudioDevicePropertyScopeOutput, kAudioObjectPropertyElementMain };
    Float32 was = 0;
    UInt32 size = sizeof was;
    Boolean can = false;
    AudioDeviceID d = speakers();
    if (AudioObjectGetPropertyData(d, &at, 0, NULL, &size, &was) || AudioObjectIsPropertySettable(d, &at, &can) || !can) return problem(@"what the sound comes out of has its own volume, which I cannot change");
    double go = wanted(to, was * 100);
    if (isnan(go)) return problem(@"volume needs to: 0 to 100, or +10 or -10");
    Float32 now = (Float32)(go / 100);
    return AudioObjectSetPropertyData(d, &at, 0, NULL, sizeof now, &now) ? problem(@"it would not change") : @{ @"now": @(round(go)), @"was": @(round(was * 100)) };
}
static NSDictionary *mute(BOOL on) {
    AudioObjectPropertyAddress at = { kAudioDevicePropertyMute, kAudioDevicePropertyScopeOutput, kAudioObjectPropertyElementMain };
    UInt32 was = 0, now = on, size = sizeof was;
    AudioDeviceID d = speakers();
    if (AudioObjectGetPropertyData(d, &at, 0, NULL, &size, &was) || AudioObjectSetPropertyData(d, &at, 0, NULL, sizeof now, &now)) return problem(@"what the sound comes out of cannot be muted from here");
    return @{ @"now": on ? @"muted" : @"not muted", @"was": was ? @"muted" : @"not muted" };
}

// ---- the apps running ----

// the running app they mean: its name exactly, or the only one that begins so
static NSRunningApplication *running(NSString *name) {
    NSMutableArray<NSRunningApplication *> *like = [NSMutableArray array];
    for (NSRunningApplication *a in NSWorkspace.sharedWorkspace.runningApplications) {
        if (a.activationPolicy != NSApplicationActivationPolicyRegular || !a.localizedName) continue;
        if ([a.localizedName caseInsensitiveCompare:name] == NSOrderedSame) return a;
        if (name.length > 2 && [a.localizedName.lowercaseString hasPrefix:name.lowercaseString]) [like addObject:a];
    }
    return like.count == 1 ? like[0] : nil;
}
// asked to leave, never forced: one with something unsaved asks them itself, and is still open after
static NSDictionary *left(NSArray *names, BOOL quit) {
    NSMutableArray<NSRunningApplication *> *going = [NSMutableArray array];
    NSMutableArray *done = [NSMutableArray array], *stayed = [NSMutableArray array], *none = [NSMutableArray array];
    for (NSString *name in names) {
        if (![name isKindOfClass:NSString.class]) continue;
        NSRunningApplication *a = running(name);
        if (!a) { [none addObject:name]; continue; }
        // Finder is the Mac's own, and kin does not put itself out
        if (quit && ([a.bundleIdentifier isEqual:@"com.apple.finder"] || [a.bundleIdentifier hasPrefix:@"dev.vow.app.kin"])) { [stayed addObject:a.localizedName]; continue; }
        if (quit) { [a terminate]; [going addObject:a]; } else { [a hide]; [done addObject:a.localizedName]; }
    }
    NSDate *by = [NSDate dateWithTimeIntervalSinceNow:LEAVING];
    BOOL (^waiting)(void) = ^{ for (NSRunningApplication *a in going) if (!a.terminated) return YES; return NO; };
    while (waiting() && by.timeIntervalSinceNow > 0) [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.1]];
    for (NSRunningApplication *a in going) [a.terminated ? done : stayed addObject:a.localizedName];
    return @{ @"done": done, @"stayed": stayed, @"not_open": none };
}

// ---- the clipboard ----

static NSDictionary *copied(void) {
    NSPasteboard *board = NSPasteboard.generalPasteboard;
    // what a password manager copies says it is secret: it is never read
    for (NSString *type in board.types) if ([type hasPrefix:@"org.nspasteboard.ConcealedType"] || [type hasPrefix:@"com.agilebits.onepassword"]) return problem(@"what they copied last is marked as secret, so it is not read");
    NSArray<NSURL *> *files = [board readObjectsForClasses:@[NSURL.class] options:@{ NSPasteboardURLReadingFileURLsOnlyKey: @YES }];
    if (files.count) return @{ @"files": [files valueForKey:@"path"] };
    NSString *words = [board stringForType:NSPasteboardTypeString];
    if (words.length) return @{ @"words": words.length > COPIED ? [[words substringToIndex:COPIED] stringByAppendingString:@"…"] : words };
    NSData *tiff = [board dataForType:NSPasteboardTypeTIFF] ?: [board dataForType:NSPasteboardTypePNG];
    NSBitmapImageRep *rep = tiff ? [NSBitmapImageRep imageRepWithData:tiff] : nil;
    NSData *jpeg = [rep representationUsingType:NSBitmapImageFileTypeJPEG properties:@{ NSImageCompressionFactor: @0.8 }];
    if (jpeg) return @{ @"picture": [@"data:image/jpeg;base64," stringByAppendingString:[jpeg base64EncodedStringWithOptions:0]] };
    return problem(@"nothing is copied");
}
static NSDictionary *copy(NSString *words) {
    if (!words.length) return problem(@"copy needs body: the words to put on their clipboard");
    [NSPasteboard.generalPasteboard clearContents];
    return [NSPasteboard.generalPasteboard setString:words forType:NSPasteboardTypeString] ? @{ @"now": @"copied" } : problem(@"it would not copy");
}

// ---- their Shortcuts ----

static NSString *shortcuts(NSArray *say, NSTimeInterval most, BOOL *over) {
    NSTask *t = [NSTask new];
    NSPipe *out = [NSPipe pipe];
    t.executableURL = [NSURL fileURLWithPath:@"/usr/bin/shortcuts"];
    t.arguments = say;
    t.standardOutput = out;
    t.standardError = out;
    t.standardInput = NSFileHandle.fileHandleWithNullDevice;
    if (![t launchAndReturnError:nil]) return nil;
    __block NSData *got = nil;
    dispatch_semaphore_t done = dispatch_semaphore_create(0);
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{ got = [out.fileHandleForReading readDataToEndOfFile]; dispatch_semaphore_signal(done); });
    *over = dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(most * NSEC_PER_SEC))) == 0;
    if (!*over) return @"";
    [t waitUntilExit];
    NSString *said = [[NSString alloc] initWithData:got encoding:NSUTF8StringEncoding] ?: @"";
    return t.terminationStatus ? nil : [said stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
}
static NSArray<NSString *> *theirShortcuts(void) {
    BOOL over = NO;
    NSString *all = shortcuts(@[@"list"], 6, &over);
    return all.length ? [all componentsSeparatedByString:@"\n"] : @[];
}
static NSDictionary *shortcut(NSString *name, NSString *given) {
    NSString *called = nil;
    for (NSString *one in theirShortcuts()) if ([one caseInsensitiveCompare:name] == NSOrderedSame) called = one;
    if (!called) return @{ @"problem": [NSString stringWithFormat:@"they have no Shortcut called %@", name], @"shortcuts": theirShortcuts() };
    NSMutableArray *say = [@[@"run", called] mutableCopy];
    NSString *in = nil, *out = [NSTemporaryDirectory() stringByAppendingPathComponent:[NSUUID.UUID.UUIDString stringByAppendingString:@".txt"]];
    if (given.length) {
        in = [NSTemporaryDirectory() stringByAppendingPathComponent:[NSUUID.UUID.UUIDString stringByAppendingString:@".txt"]];
        [given writeToFile:in atomically:YES encoding:NSUTF8StringEncoding error:nil];
        [say addObjectsFromArray:@[@"--input-path", in]];
    }
    [say addObjectsFromArray:@[@"--output-path", out, @"--output-type", @"public.plain-text"]];
    BOOL over = NO;
    NSString *said = shortcuts(say, SHORTCUT, &over);
    if (!over) return said ? @{ @"ran": called, @"going": @YES } : problem(@"Shortcuts would not start");
    NSString *gave = [NSString stringWithContentsOfFile:out encoding:NSUTF8StringEncoding error:nil] ?: @"";
    if (in) [NSFileManager.defaultManager removeItemAtPath:in error:nil];
    [NSFileManager.defaultManager removeItemAtPath:out error:nil];
    if (!said) return problem([NSString stringWithFormat:@"%@ stopped with an error", called]);
    return @{ @"ran": called, @"gave": gave.length > COPIED ? [gave substringToIndex:COPIED] : gave };
}

// ---- the Trash ----

// whether it is one kin may put in the Trash: inside their home, not hidden, and never the home itself or one of the
// folders every home has
static BOOL maySpare(NSURL *u) {
    NSArray *own = @[@"Desktop", @"Documents", @"Downloads", @"Movies", @"Music", @"Pictures", @"Library", @"Applications", @"Public"];
    if (!u) return NO;
    NSString *path = u.path.stringByStandardizingPath, *home = NSHomeDirectory().stringByStandardizingPath;
    if (![path hasPrefix:[home stringByAppendingString:@"/"]]) return NO;
    NSArray *under = [path substringFromIndex:home.length + 1].pathComponents;
    return under.count > 1 ? ![under[0] isEqual:@"Library"] : ![own containsObject:under[0]];
}
// never deleted, only moved to the Trash, where Finder's Put Back returns it
static NSDictionary *trash(NSArray *paths, NSURL *(*theirs)(NSString *)) {
    NSMutableArray *done = [NSMutableArray array], *not = [NSMutableArray array];
    for (NSString *path in paths) {
        if (![path isKindOfClass:NSString.class]) continue;
        NSURL *u = theirs(path);
        BOOL may = maySpare(u);
        NSError *wrong = nil;
        if (may && [NSFileManager.defaultManager trashItemAtURL:u resultingItemURL:nil error:&wrong]) [done addObject:path];
        else [not addObject:[NSString stringWithFormat:@"%@ (%@)", path, may ? wrong.localizedDescription : @"not one I may move"]];
    }
    return @{ @"done": done, @"not": not };
}

NSDictionary *handled(NSDictionary *wish, NSURL *(*theirs)(NSString *)) {
    NSString *(^given)(NSString *) = ^(NSString *key) { return [wish[key] isKindOfClass:NSString.class] ? wish[key] : @""; };
    NSArray *(^list)(NSString *) = ^(NSString *key) { return [wish[key] isKindOfClass:NSArray.class] ? wish[key] : @[]; };
    NSString *what = given(@"do");
    if ([what isEqual:@"dark"] || [what isEqual:@"light"]) return dark([what isEqual:@"dark"]);
    if ([what isEqual:@"brightness"]) return brightness(given(@"to"));
    if ([what isEqual:@"volume"]) return volume(given(@"to"));
    if ([what isEqual:@"mute"] || [what isEqual:@"unmute"]) return mute([what isEqual:@"mute"]);
    if ([what isEqual:@"quit"] || [what isEqual:@"hide"]) return left(list(@"apps"), [what isEqual:@"quit"]);
    if ([what isEqual:@"copied"]) return copied();
    if ([what isEqual:@"copy"]) return copy(given(@"body"));
    if ([what isEqual:@"list_shortcuts"]) return @{ @"shortcuts": theirShortcuts() };
    if ([what isEqual:@"shortcut"]) return shortcut(given(@"name"), given(@"body"));
    if ([what isEqual:@"trash"]) return trash(list(@"files"), theirs);
    return problem([NSString stringWithFormat:@"there is no %@ to do", what]);
}
