// Whether they are there (ADR 0072): every few seconds, how long since they last touched the Mac, whether the screen is
// locked, and whether an app is keeping the screen on (a film, a call), left in one small file for kin. It hears no
// key and sees no screen: only how long it has been. It ends with kin.
#import <Cocoa/Cocoa.h>
#import <IOKit/pwr_mgt/IOPMLib.h>

static BOOL locked(void) {
    NSDictionary *session = CFBridgingRelease(CGSessionCopyCurrentDictionary());
    return !session || [session[@"CGSSessionScreenIsLocked"] boolValue];
}

// an app of theirs with windows is keeping the screen on, as a film or a call does. What only keeps the Mac awake (a menu bar
// item, a command) says nothing about whether they are there
static BOOL playing(void) {
    CFDictionaryRef held = NULL;
    if (IOPMCopyAssertionsByProcess(&held) != kIOReturnSuccess || !held) return NO;
    NSDictionary<NSNumber *, NSArray<NSDictionary *> *> *by = CFBridgingRelease(held);
    for (NSNumber *pid in by) {
        if ([NSRunningApplication runningApplicationWithProcessIdentifier:pid.intValue].activationPolicy != NSApplicationActivationPolicyRegular) continue;
        for (NSDictionary *a in by[pid]) if ([a[(__bridge NSString *)kIOPMAssertionTypeKey] isEqual:(__bridge NSString *)kIOPMAssertPreventUserIdleDisplaySleep] || [a[(__bridge NSString *)kIOPMAssertionTypeKey] isEqual:(__bridge NSString *)kIOPMAssertionTypeNoDisplaySleep]) return YES;
    }
    return NO;
}

int here(NSString *file) {
    while (getppid() != 1) {
        @autoreleasepool {
            double idle = CGEventSourceSecondsSinceLastEventType(kCGEventSourceStateCombinedSessionState, kCGAnyInputEventType);
            NSString *said = [NSString stringWithFormat:@"{\"idle\": %.0f, \"locked\": %@, \"playing\": %@}", idle, locked() ? @"true" : @"false", playing() ? @"true" : @"false"];
            [said writeToFile:file atomically:YES encoding:NSUTF8StringEncoding error:nil];
        }
        sleep(4);
    }
    return 0;
}
