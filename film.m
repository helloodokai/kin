// kin's player: shows a film over kin's window, in the place kin's page has stepped back for it. The page cannot
// hold a film itself (its policy loads nothing from the web and frames nothing), and kin cannot run programs, so
// grow.sh, beside it, runs this when kin leaves a wish in film/want, and ends it when the wish is to stop.
//   kin-film SPEC.json      SPEC: {"kind": "youtube"|"vimeo"|"file", "address": "...", "top": N, "side": N, "bottom": N}
// The film sits in kin's window less those margins, as large as fits at 16:9, and moves with the window. It forms
// once the film is ready and dissolves when it is ended (SIGTERM). It never takes the keyboard from kin, so Esc in
// kin ends it, and a click on the film brings kin forward first; clicks reach the film's own controls. Sound plays:
// the person chose to watch.
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
#import <QuartzCore/QuartzCore.h>
#include <libproc.h>

static const CGFloat RATIO = 16.0 / 9.0;

// a panel that never becomes key, so the keyboard stays with kin
@interface Screen : NSPanel
@end
@implementation Screen
- (BOOL)canBecomeKeyWindow { return NO; }
- (BOOL)canBecomeMainWindow { return NO; }
@end

@interface Film : NSObject <WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler>
@property(strong) Screen *panel;
@property(strong) WKWebView *web;
@property CGFloat top, side, bottom;
@property pid_t kin;
@property BOOL shown, ending;
@end

// kin's window: the largest ordinary window of a process running Kin.app's Vow program (it has small ones too)
static BOOL kinWindow(pid_t *pid, CGWindowID *number, CGRect *bounds) {
    CFArrayRef list = CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements, kCGNullWindowID);
    if (!list) return NO;
    BOOL found = NO;
    for (NSDictionary *w in (__bridge NSArray *)list) {
        if ([w[(id)kCGWindowLayer] intValue] != 0) continue;
        pid_t p = [w[(id)kCGWindowOwnerPID] intValue];
        char path[PROC_PIDPATHINFO_MAXSIZE];
        if (proc_pidpath(p, path, sizeof path) <= 0 || !strstr(path, "/Kin.app/Contents/MacOS/Kin-vow")) continue;
        CGRect r;
        if (!CGRectMakeWithDictionaryRepresentation((__bridge CFDictionaryRef)w[(id)kCGWindowBounds], &r)) continue;
        if (found && r.size.width * r.size.height <= bounds->size.width * bounds->size.height) continue;
        *pid = p; *number = [w[(id)kCGWindowNumber] unsignedIntValue]; *bounds = r;
        found = YES;
    }
    CFRelease(list);
    return found;
}

// is the window just in front of kin's our own?
static BOOL justAbove(CGWindowID ours, CGWindowID kin) {
    CFArrayRef list = CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenAboveWindow, kin);
    if (!list) return NO;
    BOOL yes = NO;
    for (NSDictionary *w in [(__bridge NSArray *)list reverseObjectEnumerator]) {     // nearest to kin first
        if ([w[(id)kCGWindowLayer] intValue] != 0) continue;
        yes = [w[(id)kCGWindowNumber] unsignedIntValue] == ours;
        break;
    }
    CFRelease(list);
    return yes;
}

@implementation Film
- (void)follow {
    pid_t pid; CGWindowID number; CGRect b;
    if (self.kin && kill(self.kin, 0) != 0) exit(0);                   // kin has gone: so does its film
    if (!kinWindow(&pid, &number, &b)) { [self.panel orderOut:nil]; return; }   // hidden, minimised, another space
    self.kin = pid;
    // kin's window, from the top-left of the main screen, into Cocoa's bottom-up screen space
    CGFloat H = NSScreen.screens.firstObject.frame.size.height;
    CGFloat w = MAX(160, MIN(b.size.width - 2 * self.side, (b.size.height - self.top - self.bottom) * RATIO));
    CGFloat h = w / RATIO;
    CGFloat x = b.origin.x + (b.size.width - w) / 2;
    CGFloat y = b.origin.y + self.top + (b.size.height - self.top - self.bottom - h) / 2;
    NSRect f = NSMakeRect(round(x), round(H - y - h), round(w), round(h));
    if (!NSEqualRects(f, self.panel.frame)) [self.panel setFrame:f display:YES];
    if (!self.panel.isVisible || !justAbove((CGWindowID)self.panel.windowNumber, number))
        [self.panel orderWindow:NSWindowAbove relativeTo:(NSInteger)number];
}

// the film forms once it can be seen, never as a black box first
- (void)userContentController:(WKUserContentController *)ucc didReceiveScriptMessage:(WKScriptMessage *)m { [self show]; }
- (void)show {
    if (self.shown || self.ending) return;
    self.shown = YES;
    [NSAnimationContext runAnimationGroup:^(NSAnimationContext *c) {
        c.duration = 0.7;
        c.timingFunction = [CAMediaTimingFunction functionWithName:kCAMediaTimingFunctionEaseOut];
        self.panel.animator.alphaValue = 1;
    }];
}
- (void)end {
    if (self.ending) return;
    self.ending = YES;
    [NSAnimationContext runAnimationGroup:^(NSAnimationContext *c) {
        c.duration = 0.35;
        c.timingFunction = [CAMediaTimingFunction functionWithName:kCAMediaTimingFunctionEaseIn];
        self.panel.animator.alphaValue = 0;
    } completionHandler:^{ exit(0); }];
}

// the film's own page stays as it is; a link it opens (the service's name, "watch on ...") goes to the browser
- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)nav decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    if (nav.navigationType == WKNavigationTypeLinkActivated && nav.targetFrame.isMainFrame) {
        [[NSWorkspace sharedWorkspace] openURL:nav.request.URL];
        decide(WKNavigationActionPolicyCancel);
        return;
    }
    decide(WKNavigationActionPolicyAllow);
}
- (WKWebView *)webView:(WKWebView *)web createWebViewWithConfiguration:(WKWebViewConfiguration *)c forNavigationAction:(WKNavigationAction *)nav windowFeatures:(WKWindowFeatures *)f {
    NSURL *u = nav.request.URL;
    if ([u.scheme isEqualToString:@"https"]) [[NSWorkspace sharedWorkspace] openURL:u];
    return nil;
}
@end

// the page the player loads: the film alone on black, telling the player when it can be seen
static NSString *page(NSString *kind, NSString *address) {
    NSData *j = [NSJSONSerialization dataWithJSONObject:@[address] options:0 error:nil];
    NSString *quoted = [[NSString alloc] initWithData:j encoding:NSUTF8StringEncoding];   // ["..."], slashes escaped
    NSString *style = @"html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe,video{display:block;width:100%;height:100%;border:0}";
    NSString *ready = @"const ready=()=>webkit.messageHandlers.ready.postMessage(1);";
    if ([kind isEqualToString:@"file"])
        return [NSString stringWithFormat:@"<!doctype html><meta charset=utf-8><style>%@</style><video id=v controls autoplay playsinline></video>"
                "<script>%@v.addEventListener('loadeddata',()=>setTimeout(ready,120),{once:true});v.addEventListener('error',ready);v.src=%@[0]</script>", style, ready, quoted];
    return [NSString stringWithFormat:@"<!doctype html><meta charset=utf-8><style>%@</style>"
            "<iframe id=f allow=\"autoplay; encrypted-media; picture-in-picture\" referrerpolicy=\"strict-origin-when-cross-origin\"></iframe>"
            "<script>%@f.addEventListener('load',()=>setTimeout(ready,450),{once:true});f.src=%@[0]</script>", style, ready, quoted];
}

int main(int argc, const char **argv) {
    @autoreleasepool {
        if (argc < 2) return 2;
        NSData *d = [NSData dataWithContentsOfFile:[NSString stringWithUTF8String:argv[1]]];
        NSDictionary *spec = d ? [NSJSONSerialization JSONObjectWithData:d options:0 error:nil] : nil;
        NSString *kind = spec[@"kind"], *address = spec[@"address"];
        if (![kind isKindOfClass:[NSString class]] || ![address isKindOfClass:[NSString class]] || ![address hasPrefix:@"https://"]) return 2;

        [NSApplication sharedApplication];
        [NSApp setActivationPolicy:NSApplicationActivationPolicyAccessory];     // no Dock icon, no menu bar
        Film *film = [[Film alloc] init];
        film.top = [spec[@"top"] doubleValue]; film.side = [spec[@"side"] doubleValue]; film.bottom = [spec[@"bottom"] doubleValue];

        film.panel = [[Screen alloc] initWithContentRect:NSMakeRect(0, 0, 640, 360)
                                               styleMask:NSWindowStyleMaskBorderless | NSWindowStyleMaskNonactivatingPanel
                                                 backing:NSBackingStoreBuffered defer:NO];
        film.panel.opaque = NO;
        film.panel.backgroundColor = NSColor.clearColor;
        film.panel.hasShadow = NO;
        film.panel.alphaValue = 0;
        film.panel.becomesKeyOnlyIfNeeded = YES;
        film.panel.hidesOnDeactivate = NO;
        film.panel.collectionBehavior = NSWindowCollectionBehaviorFullScreenAuxiliary | NSWindowCollectionBehaviorManaged;

        WKWebViewConfiguration *cfg = [[WKWebViewConfiguration alloc] init];
        cfg.websiteDataStore = [WKWebsiteDataStore nonPersistentDataStore];   // nothing kept after the film
        cfg.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone;
        [cfg.userContentController addScriptMessageHandler:film name:@"ready"];
        film.web = [[WKWebView alloc] initWithFrame:film.panel.contentView.bounds configuration:cfg];
        film.web.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
        film.web.navigationDelegate = film;
        film.web.UIDelegate = film;
        film.web.wantsLayer = YES;
        film.web.layer.cornerRadius = 6;
        film.web.layer.masksToBounds = YES;
        film.panel.contentView = film.web;
        // the embedded players want to know which site holds them
        [film.web loadHTMLString:page(kind, address) baseURL:[NSURL URLWithString:@"https://kin.localhost/"]];

        [film follow];
        [NSTimer scheduledTimerWithTimeInterval:1.0 / 60 repeats:YES block:^(NSTimer *t) { [film follow]; }];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 8 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{ [film show]; });   // slow to say so
        signal(SIGTERM, SIG_IGN);
        dispatch_source_t term = dispatch_source_create(DISPATCH_SOURCE_TYPE_SIGNAL, SIGTERM, 0, dispatch_get_main_queue());
        dispatch_source_set_event_handler(term, ^{ [film end]; });
        dispatch_resume(term);
        // a click on the film brings kin forward with it, so Esc (kin's) always ends the film
        [NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskLeftMouseDown handler:^NSEvent *(NSEvent *e) {
            if (film.kin) [[NSRunningApplication runningApplicationWithProcessIdentifier:film.kin] activateWithOptions:0];
            return e;
        }];
        [NSApp run];
    }
    return 0;
}
