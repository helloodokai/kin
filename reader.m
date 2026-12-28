// kin's reader: what is in a folder of the person's, or in one file there, when they ask kin about it. It lists,
// finds, reads and opens, and changes nothing, only inside their home folder, and never what is hidden, in Library, or not on this Mac. kin cannot read outside
// its own folders, so grow.sh, beside it, runs this when kin leaves a wish in folders/. macOS asks the person itself before
// their Desktop, Documents or Downloads is read.
//   kin-read WISH      WISH is one of these, and what it cannot do comes back as {problem}:
//                        {folder, words}      what is in it: {path, files: [{name, kind, size, changed, words}], more}
//                        {folder, name}       one file: {path, words}, or a picture's {path, picture}
//                        {folder, find}       files by the words in their names or in them: as a list, each with where it is, in
//                        {folder, name, open, app}   opened in its own app or that one: {opened}
//                        {mac}                how the Mac itself is (vitals.m)
//   kin-read --file FILE   the words in a copy of a file they dropped on kin: {words}, or {problem}
//   kin-read --ready   reads nothing, so macOS gets its models ready: a new kin's first scan can take it most of a minute
//   kin-read --mac     how the Mac itself is (vitals.m)
//   kin-read --icon APP   an open app's icon as pixels, for the flock to form its mark (ADR 0054)
#import <Cocoa/Cocoa.h>
#import <Quartz/Quartz.h>
#import <Vision/Vision.h>

#import "handle.h"
NSDictionary *vitals(void);   // vitals.m

static const NSUInteger FILES = 60, FOUND = 25, SEARCHED = 400, OPENING = 1500, OPENINGS = 24000, WHOLE = 40000;
// how long a walk through their folders goes on, in seconds
static const NSTimeInterval WALKED = 1;
static const long long HEAVY = 40 * 1024 * 1024;
static const NSTimeInterval COUNTING = 1.5;   // for all the folders in one together

static int say(NSDictionary *what) {
    [NSFileHandle.fileHandleWithStandardOutput writeData:[NSJSONSerialization dataWithJSONObject:what options:0 error:nil]];
    return 0;
}

// a place inside their home that is theirs to be asked about, or nil
static NSURL *theirs(NSString *path) {
    NSString *home = NSHomeDirectory().stringByResolvingSymlinksInPath;
    NSString *full = [path hasPrefix:@"~"] ? path.stringByExpandingTildeInPath : [path hasPrefix:@"/"] ? path : [NSHomeDirectory() stringByAppendingPathComponent:path];
    full = full.stringByStandardizingPath.stringByResolvingSymlinksInPath;
    if (![full isEqual:home] && ![full hasPrefix:[home stringByAppendingString:@"/"]]) return nil;
    NSArray *parts = [full substringFromIndex:home.length].pathComponents;
    for (NSString *part in parts) if ([part hasPrefix:@"."] || [part isEqual:@"Library"]) return nil;
    return [NSURL fileURLWithPath:full];
}

static NSString *clipped(NSString *s, NSUInteger most) {
    s = [s stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
    return s.length <= most ? s : [s substringToIndex:[s rangeOfComposedCharacterSequenceAtIndex:most].location];
}

// the words on a scanned PDF's pages, which holds pictures of them and no text: the Mac reads the first few pages itself
static const NSUInteger SCANNED = 12;
static NSString *onPicture(CGImageRef picture) {
    VNRecognizeTextRequest *words = [VNRecognizeTextRequest new];
    words.automaticallyDetectsLanguage = YES;
    [[[VNImageRequestHandler alloc] initWithCGImage:picture options:@{}] performRequests:@[words] error:nil];
    NSMutableString *out = [NSMutableString string];
    for (VNRecognizedTextObservation *o in words.results) [out appendFormat:@"%@\n", [o topCandidates:1].firstObject.string ?: @""];
    return out;
}
static NSString *scanned(PDFDocument *pdf) {
    NSMutableString *out = [NSMutableString string];
    for (NSUInteger i = 0; i < pdf.pageCount && i < SCANNED; i++) {
        PDFPage *page = [pdf pageAtIndex:i];
        NSSize size = [page boundsForBox:kPDFDisplayBoxCropBox].size;
        CGFloat k = 2200 / MAX(MAX(size.width, size.height), 1);
        CGImageRef picture = [[page thumbnailOfSize:NSMakeSize(size.width * k, size.height * k) forBox:kPDFDisplayBoxCropBox] CGImageForProposedRect:NULL context:nil hints:nil];
        if (!picture) continue;
        [out appendFormat:@"%@\n", onPicture(picture)];
    }
    return out;
}
static int ready(void) {
    NSImage *blank = [NSImage imageWithSize:NSMakeSize(64, 64) flipped:NO drawingHandler:^BOOL(NSRect r) { [NSColor.whiteColor set]; NSRectFill(r); return YES; }];
    onPicture([blank CGImageForProposedRect:NULL context:nil hints:nil]);
    return 0;
}

// one part of an Office file (it is a zip of XML), nil when it has none by that name
static NSXMLDocument *part(NSURL *file, NSString *name) {
    NSTask *zip = [NSTask new];
    zip.executableURL = [NSURL fileURLWithPath:@"/usr/bin/unzip"];
    zip.arguments = @[@"-p", file.path, name];
    NSPipe *out = [NSPipe pipe];
    zip.standardOutput = out; zip.standardError = NSFileHandle.fileHandleWithNullDevice;
    if (![zip launchAndReturnError:nil]) return nil;
    NSData *xml = [out.fileHandleForReading readDataUpToLength:HEAVY error:nil];
    [out.fileHandleForReading closeFile];
    [zip waitUntilExit];
    return xml.length ? [[NSXMLDocument alloc] initWithData:xml options:NSXMLNodeLoadExternalEntitiesNever error:nil] : nil;
}
static NSArray<NSXMLElement *> *all(NSXMLNode *in, NSString *name) {
    NSMutableArray *out = [NSMutableArray array];
    for (NSXMLNode *n in in.children) {
        if (n.kind != NSXMLElementKind) continue;
        if ([n.localName isEqual:name]) [out addObject:n];
        [out addObjectsFromArray:all(n, name)];
    }
    return out;
}
static NSString *joined(NSXMLNode *in, NSString *name) {
    return [[all(in, name) valueForKey:@"stringValue"] componentsJoinedByString:@""];
}

// a presentation's words, a slide at a time
static NSString *slides(NSURL *file, NSUInteger most) {
    NSMutableString *out = [NSMutableString string];
    for (NSUInteger i = 1; out.length < most; i++) {
        NSXMLDocument *slide = part(file, [NSString stringWithFormat:@"ppt/slides/slide%lu.xml", i]);
        if (!slide) break;
        [out appendFormat:@"Slide %lu\n", i];
        for (NSXMLElement *p in all(slide, @"p")) { NSString *line = joined(p, @"t"); if (line.length) [out appendFormat:@"%@\n", line]; }
        [out appendString:@"\n"];
    }
    return out;
}

// which of a spreadsheet's cell styles show a number as a date
static NSIndexSet *dated(NSURL *file) {
    NSXMLDocument *styles = part(file, @"xl/styles.xml");
    NSMutableSet *own = [NSMutableSet set];
    for (NSXMLElement *f in all(styles, @"numFmt")) {
        NSString *code = [[f attributeForName:@"formatCode"].stringValue.lowercaseString stringByReplacingOccurrencesOfString:@"\\[[^]]*\\]|\"[^\"]*\"" withString:@"" options:NSRegularExpressionSearch range:NSMakeRange(0, [f attributeForName:@"formatCode"].stringValue.length)];
        if ([code rangeOfString:@"[ydh]" options:NSRegularExpressionSearch].length) [own addObject:@([f attributeForName:@"numFmtId"].stringValue.integerValue)];
    }
    NSMutableIndexSet *out = [NSMutableIndexSet indexSet];
    NSArray *xfs = all(all(styles, @"cellXfs").firstObject, @"xf");
    [xfs enumerateObjectsUsingBlock:^(NSXMLElement *x, NSUInteger i, BOOL *stop) {
        NSInteger n = [x attributeForName:@"numFmtId"].stringValue.integerValue;
        if ((n >= 14 && n <= 22) || (n >= 45 && n <= 47) || [own containsObject:@(n)]) [out addIndex:i];
    }];
    return out;
}

// a spreadsheet's sheets as rows of cells with a tab between, an empty cell kept so the columns stay in line
static NSString *sheets(NSURL *file, NSUInteger most) {
    NSMutableArray *shared = [NSMutableArray array];
    for (NSXMLElement *s in all(part(file, @"xl/sharedStrings.xml"), @"si")) [shared addObject:joined(s, @"t")];
    NSArray *names = all(part(file, @"xl/workbook.xml"), @"sheet");
    NSIndexSet *dates = dated(file);
    NSDateFormatter *day = [NSDateFormatter new];
    day.locale = [NSLocale localeWithLocaleIdentifier:@"en_US_POSIX"]; day.timeZone = [NSTimeZone timeZoneForSecondsFromGMT:0];
    NSMutableString *out = [NSMutableString string];
    for (NSUInteger i = 1; out.length < most; i++) {
        NSXMLDocument *sheet = part(file, [NSString stringWithFormat:@"xl/worksheets/sheet%lu.xml", i]);
        if (!sheet) break;
        [out appendFormat:@"Sheet %@\n", i <= names.count ? [names[i - 1] attributeForName:@"name"].stringValue : @(i)];
        for (NSXMLElement *row in all(sheet, @"row")) {
            NSMutableArray *cells = [NSMutableArray array];
            for (NSXMLElement *c in all(row, @"c")) {
                NSUInteger at = 0;
                NSString *ref = [c attributeForName:@"r"].stringValue ?: @"";
                for (NSUInteger j = 0; j < ref.length && isalpha([ref characterAtIndex:j]); j++) at = at * 26 + (toupper([ref characterAtIndex:j]) - 'A' + 1);
                while (at && at < 200 && cells.count < at - 1) [cells addObject:@""];
                NSString *type = [c attributeForName:@"t"].stringValue ?: @"", *value = joined(c, @"v");
                if ([type isEqual:@"s"]) value = (NSUInteger)value.integerValue < shared.count ? shared[value.integerValue] : @"";
                else if ([type isEqual:@"inlineStr"]) value = joined(c, @"t");
                else if ([type isEqual:@"b"]) value = value.integerValue ? @"yes" : @"no";
                else if (!type.length || [type isEqual:@"n"]) {
                    double n = value.doubleValue;
                    if (value.length && [dates containsIndex:[c attributeForName:@"s"].stringValue.integerValue]) {
                        // a day counted from the end of 1899, its time the fraction; under one it is a time alone
                        day.dateFormat = n < 1 ? @"HH:mm" : n == floor(n) ? @"yyyy-MM-dd" : @"yyyy-MM-dd HH:mm";
                        value = [day stringFromDate:[NSDate dateWithTimeIntervalSince1970:round((n - 25569) * 86400)]];
                    } else if (value.length) value = [NSString stringWithFormat:@"%.12g", n];
                }
                [cells addObject:[value stringByReplacingOccurrencesOfString:@"\n" withString:@" "]];
            }
            if ([[cells componentsJoinedByString:@""] length]) [out appendFormat:@"%@\n", [cells componentsJoinedByString:@"\t"]];
            if (out.length >= most) break;
        }
        [out appendString:@"\n"];
    }
    return out;
}

// the words in a file, "" for one that has none kin can read (a picture, a film, one still in iCloud)
static NSString *wordsIn(NSURL *file, NSUInteger most) {
    NSNumber *size = nil; UTType *type = nil; NSString *cloud = nil;
    [file getResourceValue:&size forKey:NSURLFileSizeKey error:nil];
    [file getResourceValue:&type forKey:NSURLContentTypeKey error:nil];
    [file getResourceValue:&cloud forKey:NSURLUbiquitousItemDownloadingStatusKey error:nil];
    if (cloud && ![cloud isEqual:NSURLUbiquitousItemDownloadingStatusCurrent]) return @"";
    if (!type || size.longLongValue > HEAVY) return @"";
    if ([type conformsToType:UTTypePDF]) {
        PDFDocument *pdf = [[PDFDocument alloc] initWithURL:file];
        NSMutableString *out = [NSMutableString string];
        for (NSUInteger i = 0; i < pdf.pageCount && out.length < most; i++) [out appendFormat:@"%@\n", [pdf pageAtIndex:i].string ?: @""];
        // reading a scan takes a second or two a page: only for a file asked for by itself, never for a whole folder's openings
        return clipped(clipped(out, most).length || most < WHOLE ? out : scanned(pdf), most);
    }
    if ([type conformsToType:UTTypeText] && ![type conformsToType:UTTypeRTF]) {
        NSStringEncoding found;
        NSString *text = [NSString stringWithContentsOfURL:file encoding:NSUTF8StringEncoding error:nil]
            ?: [NSString stringWithContentsOfURL:file usedEncoding:&found error:nil];
        return clipped(text ?: @"", most);
    }
    if ([@[@"rtf", @"rtfd", @"doc", @"docx", @"odt"] containsObject:file.pathExtension.lowercaseString])
        return clipped([[NSAttributedString alloc] initWithURL:file options:@{} documentAttributes:nil error:nil].string ?: @"", most);
    if ([file.pathExtension.lowercaseString isEqual:@"xlsx"]) return clipped(sheets(file, most), most);
    if ([file.pathExtension.lowercaseString isEqual:@"pptx"]) return clipped(slides(file, most), most);
    return @"";
}

// how much a folder holds, everything in it; -1 when there is more than can be counted by then
static long long held(NSURL *folder, NSDate *by) {
    long long sum = 0;
    NSArray *keys = @[NSURLFileSizeKey];
    for (NSURL *u in [NSFileManager.defaultManager enumeratorAtURL:folder includingPropertiesForKeys:keys options:0 errorHandler:^(NSURL *_, NSError *e) { return YES; }]) {
        if (by.timeIntervalSinceNow < 0) return -1;
        sum += [[u resourceValuesForKeys:keys error:nil][NSURLFileSizeKey] longLongValue];
    }
    return sum;
}

// an app's own icon, small, as rrggbbaa for each pixel, so the page can find its mark in it: {n, px}
static int icon(NSString *name) {
    NSImage *found = nil;
    for (NSRunningApplication *app in NSWorkspace.sharedWorkspace.runningApplications)
        if (app.localizedName && [app.localizedName caseInsensitiveCompare:name] == NSOrderedSame) { found = app.icon; break; }
    if (!found) return say(@{ @"n": @0 });
    const NSInteger n = 96;
    NSBitmapImageRep *rep = [[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL pixelsWide:n pixelsHigh:n bitsPerSample:8 samplesPerPixel:4
        hasAlpha:YES isPlanar:NO colorSpaceName:NSDeviceRGBColorSpace bytesPerRow:n * 4 bitsPerPixel:32];
    NSGraphicsContext.currentContext = [NSGraphicsContext graphicsContextWithBitmapImageRep:rep];
    NSGraphicsContext.currentContext.imageInterpolation = NSImageInterpolationHigh;
    [found drawInRect:NSMakeRect(0, 0, n, n)];
    [NSGraphicsContext.currentContext flushGraphics];
    NSMutableString *px = [NSMutableString stringWithCapacity:n * n * 8];
    for (NSInteger i = 0; i < n * n * 4; i++) [px appendFormat:@"%02x", rep.bitmapData[i]];
    return say(@{ @"n": @(n), @"px": px });
}

// one thing in a list: what it is, how big, when it last changed; and where it is, when they come from all over
static NSDictionary *listed(NSURL *u, NSString *words, NSDate *by, BOOL where) {
    static NSDateFormatter *day;
    if (!day) { day = [NSDateFormatter new]; day.locale = [NSLocale localeWithLocaleIdentifier:@"en_US_POSIX"]; day.dateFormat = @"yyyy-MM-dd'T'HH:mm"; }
    NSDictionary *is = [u resourceValuesForKeys:@[NSURLIsDirectoryKey, NSURLIsPackageKey, NSURLFileSizeKey, NSURLContentModificationDateKey, NSURLLocalizedTypeDescriptionKey] error:nil];
    BOOL folder = [is[NSURLIsDirectoryKey] boolValue] && ![is[NSURLIsPackageKey] boolValue];
    NSURL *real = theirs(u.path);
    NSMutableDictionary *out = [@{ @"name": u.lastPathComponent, @"kind": folder ? @"folder" : is[NSURLLocalizedTypeDescriptionKey] ?: @"file",
        @"size": folder && real && by ? @(held(real, by)) : is[NSURLFileSizeKey] ?: @0, @"changed": [day stringFromDate:is[NSURLContentModificationDateKey] ?: NSDate.distantPast], @"words": words } mutableCopy];
    if (where) out[@"in"] = [[real.path stringByDeletingLastPathComponent] stringByReplacingOccurrencesOfString:[NSHomeDirectory().stringByResolvingSymlinksInPath stringByAppendingString:@"/"] withString:@""] ?: @"";
    return out;
}

static NSDictionary *everythingIn(NSURL *place, BOOL words) {
    NSError *error = nil;
    NSArray<NSURL *> *all = [NSFileManager.defaultManager contentsOfDirectoryAtURL:place includingPropertiesForKeys:@[NSURLContentModificationDateKey]
                                                                         options:NSDirectoryEnumerationSkipsHiddenFiles error:&error];
    if (!all) return @{ @"problem": error.code == NSFileReadNoPermissionError
        ? @"macOS does not let kin read that folder. They can allow it in System Settings, Privacy & Security, Files & Folders, under Kin"
        : @"there is no such folder" };
    NSDate *(^changed)(NSURL *) = ^(NSURL *u) { NSDate *d = nil; [u getResourceValue:&d forKey:NSURLContentModificationDateKey error:nil]; return d ?: NSDate.distantPast; };
    all = [all sortedArrayUsingComparator:^(NSURL *a, NSURL *b) { return [changed(b) compare:changed(a)]; }];
    NSMutableArray *files = [NSMutableArray array];
    NSUInteger said = 0;
    NSDate *by = [NSDate dateWithTimeIntervalSinceNow:COUNTING];
    for (NSURL *u in all) {
        if (files.count == FILES) break;
        // a link that leads out of what is theirs to be asked about is listed, never read
        NSURL *real = theirs(u.path);
        NSString *opening = words && real && said < OPENINGS ? wordsIn(real, OPENING) : @"";
        said += opening.length;
        [files addObject:listed(u, opening, by, NO)];
    }
    return @{ @"path": place.path, @"files": files, @"more": @(all.count - files.count) };
}

// what Spotlight has in a place for a query, the ones they opened or changed last first. Nothing hidden, in Library, or
// inside an app or a code library
static NSArray<NSString *> *matching(NSString *how, NSURL *place) {
    MDQueryRef q = MDQueryCreate(NULL, (__bridge CFStringRef)how, NULL, NULL);
    if (!q) return @[];
    MDQuerySetSearchScope(q, (__bridge CFArrayRef)@[place.path], 0);
    MDQuerySetMaxCount(q, SEARCHED);
    NSMutableArray<NSArray *> *got = [NSMutableArray array];
    MDQueryExecute(q, kMDQuerySynchronous);
    for (CFIndex i = 0; i < MDQueryGetResultCount(q); i++) {
        MDItemRef item = (MDItemRef)MDQueryGetResultAtIndex(q, i);
        NSString *path = CFBridgingRelease(MDItemCopyAttribute(item, kMDItemPath)), *above = path.stringByDeletingLastPathComponent;
        NSDate *used = CFBridgingRelease(MDItemCopyAttribute(item, kMDItemLastUsedDate)), *changed = CFBridgingRelease(MDItemCopyAttribute(item, kMDItemContentModificationDate));
        if (path && theirs(path) && ![above containsString:@".app/"] && ![above.pathExtension isEqual:@"app"] && ![path containsString:@"/node_modules/"])
            [got addObject:@[[used ?: NSDate.distantPast laterDate:changed ?: NSDate.distantPast], path]];
    }
    CFRelease(q);
    [got sortUsingComparator:^(NSArray *a, NSArray *b) { return [b[0] compare:a[0]]; }];
    NSMutableArray *paths = [NSMutableArray array];
    for (NSArray *one in got) [paths addObject:one[1]];
    return paths;
}

// the files there and below whose names hold every word, the nearest folders first, for a second at most: Spotlight can be
// minutes behind on what was only just saved
// Looked through beside the rest: macOS may stop it at a folder to ask the person, and what is known by then still comes.
// The folder it was stopped at goes in waiting
static NSArray<NSString *> *walked(NSURL *place, NSArray<NSString *> *words, NSString **waiting) {
    NSMutableArray<NSString *> *got = [NSMutableArray array];
    __block NSString *at = @"";
    dispatch_semaphore_t done = dispatch_semaphore_create(0);
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
        NSMutableArray<NSURL *> *next = [NSMutableArray arrayWithObject:place];
        NSDate *by = [NSDate dateWithTimeIntervalSinceNow:WALKED];
        for (NSUInteger i = 0; i < next.count && by.timeIntervalSinceNow > 0; i++) {
            @synchronized (got) { at = next[i].path; }
            NSArray *there = [NSFileManager.defaultManager contentsOfDirectoryAtURL:next[i] includingPropertiesForKeys:@[NSURLIsDirectoryKey, NSURLIsPackageKey] options:NSDirectoryEnumerationSkipsHiddenFiles error:nil];
            @synchronized (got) { at = @""; }
            for (NSURL *u in there) {
                NSDictionary *is = [u resourceValuesForKeys:@[NSURLIsDirectoryKey, NSURLIsPackageKey] error:nil];
                BOOL all = theirs(u.path) != nil;
                for (NSString *word in words) all = all && [u.lastPathComponent rangeOfString:word options:NSCaseInsensitiveSearch | NSDiacriticInsensitiveSearch].length;
                if (all) @synchronized (got) { [got addObject:u.path]; }
                if ([is[NSURLIsDirectoryKey] boolValue] && ![is[NSURLIsPackageKey] boolValue] && ![@[@"node_modules", @"Library"] containsObject:u.lastPathComponent]) [next addObject:u];
            }
        }
        dispatch_semaphore_signal(done);
    });
    BOOL stopped = dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, (int64_t)((WALKED + 0.5) * NSEC_PER_SEC))) != 0;
    @synchronized (got) {
        *waiting = stopped ? at : @"";
        return [got copy];
    }
}

// files anywhere in a place of theirs by the words in their names or in them, as the Mac's own Spotlight has them: those
// named so first
static NSDictionary *foundIn(NSURL *place, NSString *asked) {
    NSMutableArray *words = [NSMutableArray array], *named = [NSMutableArray array], *either = [NSMutableArray array];
    for (NSString *one in [asked componentsSeparatedByCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet]) {
        NSString *word = [[one componentsSeparatedByCharactersInSet:[NSCharacterSet characterSetWithCharactersInString:@"\"'\\*(),?"]] componentsJoinedByString:@""];
        if (word.length < 2) continue;
        [words addObject:word];
        [named addObject:[NSString stringWithFormat:@"kMDItemFSName == \"%@*\"cdw", word]];
        [either addObject:[NSString stringWithFormat:@"(kMDItemFSName == \"%@*\"cdw || kMDItemTextContent == \"%@*\"cdw)", word, word]];
    }
    if (!named.count) return @{ @"problem": @"no words were given to look for" };
    // named so, all the words; then in the name or in it, all the words; and only when neither is there, any of them in a name
    NSArray *ways = @[[named componentsJoinedByString:@" && "], [either componentsJoinedByString:@" && "], [named componentsJoinedByString:@" || "]];
    NSMutableDictionary<NSNumber *, NSArray *> *came = [NSMutableDictionary dictionary];
    __block NSString *waiting = @"";
    dispatch_apply(ways.count + 1, DISPATCH_APPLY_AUTO, ^(size_t i) {
        NSArray *got = i < ways.count ? matching(ways[i], place) : walked(place, words, &waiting);
        @synchronized (came) { came[@(i)] = got; }
    });
    NSMutableOrderedSet<NSString *> *paths = [NSMutableOrderedSet orderedSetWithArray:came[@0]];
    [paths addObjectsFromArray:came[@(ways.count)]];
    [paths addObjectsFromArray:came[@1]];
    if (!paths.count) [paths addObjectsFromArray:came[@2]];
    NSMutableArray *files = [NSMutableArray array];
    for (NSString *path in paths) {
        if (files.count == FOUND) break;
        [files addObject:listed([NSURL fileURLWithPath:path], @"", nil, YES)];
    }
    return @{ @"path": place.path, @"found": @YES, @"files": files, @"more": @(paths.count - files.count), @"waiting": waiting.lastPathComponent };
}

// a picture of theirs, no larger than the screen needs, as a JPEG; nil when it is not one
static NSString *pictureIn(NSURL *file) {
    CGImageSourceRef from = CGImageSourceCreateWithURL((__bridge CFURLRef)file, NULL);
    if (!from) return nil;
    CGImageRef small = CGImageSourceCreateThumbnailAtIndex(from, 0, (__bridge CFDictionaryRef)@{ (id)kCGImageSourceCreateThumbnailFromImageAlways: @YES,
        (id)kCGImageSourceCreateThumbnailWithTransform: @YES, (id)kCGImageSourceThumbnailMaxPixelSize: @1600 });
    CFRelease(from);
    if (!small) return nil;
    NSData *jpeg = [[[NSBitmapImageRep alloc] initWithCGImage:small] representationUsingType:NSBitmapImageFileTypeJPEG properties:@{ NSImageCompressionFactor: @0.8 }];
    CGImageRelease(small);
    return [jpeg base64EncodedStringWithOptions:0];
}

static NSDictionary *readWhole(NSURL *file, NSString *name) {
    if (![file checkResourceIsReachableAndReturnError:nil]) return @{ @"problem": [NSString stringWithFormat:@"there is no %@ there", name] };
    NSString *said = wordsIn(file, WHOLE);
    if (said.length) return @{ @"path": file.path, @"words": said };
    UTType *type = nil;
    [file getResourceValue:&type forKey:NSURLContentTypeKey error:nil];
    NSString *picture = [type conformsToType:UTTypeImage] ? pictureIn(file) : nil;
    return picture ? @{ @"path": file.path, @"picture": picture } : @{ @"problem": [NSString stringWithFormat:@"%@ has no words to read (a film, a sound, or still in iCloud)", name] };
}

// a file or folder of theirs opened as a double click would, in the app named or its own. Only what is looked at, heard or
// read: anything that would run or install is shown to them in Finder, for them to open
static NSDictionary *openedFor(NSURL *place, NSString *app) {
    if (![place checkResourceIsReachableAndReturnError:nil]) return @{ @"problem": @"there is no such file" };
    UTType *type = nil;
    [place getResourceValue:&type forKey:NSURLContentTypeKey error:nil];
    BOOL safe = [type isEqual:UTTypeFolder];
    for (UTType *kind in @[UTTypeImage, UTTypeAudiovisualContent, UTTypeCompositeContent, UTTypeText, UTTypeSpreadsheet, UTTypePresentation, UTTypeEPUB, UTType3DContent]) safe |= [type conformsToType:kind];
    if ([type conformsToType:UTTypeScript] || [type conformsToType:UTTypeExecutable] || [@[@"command", @"tool", @"terminal"] containsObject:place.pathExtension.lowercaseString]) safe = NO;
    NSWorkspace *mac = NSWorkspace.sharedWorkspace;
    if (!safe) { [mac activateFileViewerSelectingURLs:@[place]]; return @{ @"opened": @"Finder", @"shown": @YES }; }
    NSURL *in = nil;
    if (app.length) {
        for (NSString *at in @[@"/Applications", @"/System/Applications", @"/System/Applications/Utilities", [NSHomeDirectory() stringByAppendingPathComponent:@"Applications"]]) {
            NSURL *u = [NSURL fileURLWithPath:[NSString stringWithFormat:@"%@/%@.app", at, app.lastPathComponent]];
            if (!in && [u checkResourceIsReachableAndReturnError:nil]) in = u;
        }
        if (!in) return @{ @"problem": [NSString stringWithFormat:@"there is no app called %@ on this Mac", app] };
    }
    in = in ?: [mac URLForApplicationToOpenURL:place];
    if (!in) return @{ @"problem": @"no app on this Mac opens it" };
    __block NSString *wrong = nil;
    __block BOOL over = NO;
    [mac openURLs:@[place] withApplicationAtURL:in configuration:NSWorkspaceOpenConfiguration.configuration completionHandler:^(NSRunningApplication *_, NSError *e) { wrong = e.localizedDescription; over = YES; }];
    for (NSDate *until = [NSDate dateWithTimeIntervalSinceNow:8]; !over && until.timeIntervalSinceNow > 0;) [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
    return wrong ? @{ @"problem": wrong } : @{ @"opened": in.lastPathComponent.stringByDeletingPathExtension };
}

// a file they handed kin, by its name and size, and the app it is worked on in: {app, folder, name}, or nothing. Only
// Spotlight is asked, so no folder is opened and macOS asks them nothing
static NSDictionary *whose(NSString *name, long long size) {
    if (!name.length || [name rangeOfCharacterFromSet:[NSCharacterSet characterSetWithCharactersInString:@"\"\\*"]].length) return @{};
    NSString *home = NSHomeDirectory();
    NSString *path = matching([NSString stringWithFormat:@"kMDItemFSName == \"%@\" && kMDItemFSSize == %lld", name, size], [NSURL fileURLWithPath:home]).firstObject;
    UTType *type = [UTType typeWithFilenameExtension:name.pathExtension];
    if (![path hasPrefix:[home stringByAppendingString:@"/"]] || !type) return @{};
    for (UTType *no in @[UTTypeArchive, UTTypeDiskImage, UTTypeExecutable, UTTypeApplication, UTTypeAudiovisualContent, UTTypeFont]) if ([type conformsToType:no]) return @{};
    NSURL *app = [NSWorkspace.sharedWorkspace URLForApplicationToOpenContentType:type];
    if (!app) return @{};
    NSString *folder = path.stringByDeletingLastPathComponent;
    return @{ @"app": app.lastPathComponent.stringByDeletingPathExtension, @"folder": folder.length > home.length ? [folder substringFromIndex:home.length + 1] : @"", @"name": name };
}

// what kin wished for: something done to the Mac itself, its vitals, or something of a folder of theirs
static NSDictionary *granted(NSDictionary *wish) {
    if (wish[@"do"]) return handled(wish, theirs);
    if (wish[@"mac"]) return vitals();
    NSString *(^given)(NSString *) = ^(NSString *key) { return [wish[key] isKindOfClass:NSString.class] ? wish[key] : @""; };
    if (given(@"whose").length) return whose(given(@"whose"), [wish[@"size"] isKindOfClass:NSNumber.class] ? [wish[@"size"] longLongValue] : -1);
    NSString *name = given(@"name");
    NSURL *place = theirs(name.length ? [given(@"folder") stringByAppendingPathComponent:name] : given(@"folder"));
    if (!place) return @{ @"problem": @"only what is in their home, and not hidden, can be read" };
    if (wish[@"open"]) return openedFor(place, given(@"app"));
    if (given(@"find").length) return foundIn(place, given(@"find"));
    return name.length ? readWhole(place, name) : everythingIn(place, [wish[@"words"] isKindOfClass:NSNumber.class] && [wish[@"words"] boolValue]);
}

int here(NSString *file);   // here.m
int changes(NSArray<NSString *> *folders);   // changes.m

int main(int argc, const char **argv) {
    @autoreleasepool {
        if (argc > 1 && strcmp(argv[1], "--ready") == 0) return ready();
        if (argc > 1 && strcmp(argv[1], "--mac") == 0) return say(vitals());
        if (argc > 2 && strcmp(argv[1], "--here") == 0) return here(@(argv[2]));
        if (argc > 2 && strcmp(argv[1], "--icon") == 0) return icon(@(argv[2]));
        if (argc > 2 && strcmp(argv[1], "--changes") == 0) return changes([NSProcessInfo.processInfo.arguments subarrayWithRange:NSMakeRange(2, argc - 2)]);
        if (argc > 2 && strcmp(argv[1], "--file") == 0) {
            NSString *said = wordsIn([NSURL fileURLWithPath:@(argv[2])], WHOLE);
            return say(said.length ? @{ @"words": said } : @{ @"problem": @"it has no words I can read" });
        }
        NSData *given = argc > 1 ? [NSData dataWithContentsOfFile:@(argv[1])] : nil;
        NSDictionary *wish = given ? [NSJSONSerialization JSONObjectWithData:given options:0 error:nil] : nil;
        return say([wish isKindOfClass:NSDictionary.class] ? granted(wish) : @{ @"problem": @"nothing was asked for" });
    }
}
