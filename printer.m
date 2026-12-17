// kin's printer: turns a document kin made (a self-contained HTML page, its pictures inside it) into a PDF of A4
// pages. kin cannot run programs, so grow.sh, beside it, runs this for each document kin leaves in print/.
//   kin-pdf IN.html OUT.pdf      exit 0 when OUT.pdf is written
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

@interface Printer : NSObject <WKNavigationDelegate>
@property(strong) WKWebView *web;
@property(strong) NSWindow *window;
@property(copy) NSURL *out;
@end

@implementation Printer
- (void)webView:(WKWebView *)web didFinishNavigation:(WKNavigation *)nav {
    // a moment for pictures to decode and the page to settle before it is laid out on paper
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 300 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{ [self print]; });
}
- (void)webView:(WKWebView *)web didFailNavigation:(WKNavigation *)nav withError:(NSError *)err { exit(1); }
- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)nav withError:(NSError *)err { exit(1); }

- (void)print {
    NSPrintInfo *info = [[NSPrintInfo sharedPrintInfo] copy];
    info.paperSize = NSMakeSize(595.28, 841.89);    // A4
    info.topMargin = info.bottomMargin = 56;
    info.leftMargin = info.rightMargin = 56;
    info.horizontalPagination = NSPrintingPaginationModeFit;
    info.verticalPagination = NSPrintingPaginationModeAutomatic;
    info.jobDisposition = NSPrintSaveJob;
    info.dictionary[NSPrintJobSavingURL] = self.out;
    NSPrintOperation *op = [self.web printOperationWithPrintInfo:info];
    op.showsPrintPanel = NO;
    op.showsProgressPanel = NO;
    op.view.frame = self.web.bounds;   // without a frame WebKit prints blank pages
    [op runOperationModalForWindow:self.window delegate:self didRunSelector:@selector(printed:success:context:) contextInfo:NULL];
}
- (void)printed:(NSPrintOperation *)op success:(BOOL)ok context:(void *)context { exit(ok ? 0 : 1); }
@end

int main(int argc, const char **argv) {
    @autoreleasepool {
        if (argc != 3) { fprintf(stderr, "kin-pdf IN.html OUT.pdf\n"); return 2; }
        NSString *html = [NSString stringWithContentsOfFile:@(argv[1]) encoding:NSUTF8StringEncoding error:NULL];
        if (!html) return 1;
        NSApplication *app = [NSApplication sharedApplication];
        app.activationPolicy = NSApplicationActivationPolicyProhibited;   // no Dock icon, no window shown
        Printer *p = [Printer new];
        p.out = [NSURL fileURLWithPath:@(argv[2])];
        WKWebViewConfiguration *config = [WKWebViewConfiguration new];
        p.web = [[WKWebView alloc] initWithFrame:NSMakeRect(0, 0, 483, 730) configuration:config];
        p.web.navigationDelegate = p;
        p.window = [[NSWindow alloc] initWithContentRect:p.web.frame styleMask:NSWindowStyleMaskBorderless
                                                 backing:NSBackingStoreBuffered defer:NO];
        p.window.contentView = p.web;
        [p.web loadHTMLString:html baseURL:nil];
        // a document that never finishes loading is given up on
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 30 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{ exit(1); });
        [app run];
    }
    return 1;
}
