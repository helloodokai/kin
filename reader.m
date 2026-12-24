// kin's reader: what is in a folder of the person's, or in one file there, when they ask kin about it. It only lists and
// reads, only inside their home folder, and never what is hidden, in Library, or not on this Mac. kin cannot read outside
// its own folders, so grow.sh, beside it, runs this when kin leaves a wish in folders/. macOS asks the person itself before
// their Desktop, Documents or Downloads is read.
//   kin-read WISH      WISH is {folder, name, words}: prints {path, files: [{name, kind, size, changed, words}], more}, for one
//                      name {path, words}, or {problem}
//   kin-read --file FILE   the words in a copy of a file they dropped on kin: {words}, or {problem}
//   kin-read --ready   reads nothing, so macOS gets its models ready: a new kin's first scan can take it most of a minute
//   kin-read --mac     how the Mac itself is (vitals.m)
//   kin-read --icon APP   an open app's icon as pixels, for the flock to form its mark (ADR 0054)
#import <Cocoa/Cocoa.h>
#import <Quartz/Quartz.h>
#import <Vision/Vision.h>

NSDictionary *vitals(void);   // vitals.m

static const NSUInteger FILES = 60, OPENING = 1500, OPENINGS = 24000, WHOLE = 40000;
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

int main(int argc, const char **argv) {
    @autoreleasepool {
        if (argc > 1 && strcmp(argv[1], "--ready") == 0) return ready();
        if (argc > 1 && strcmp(argv[1], "--mac") == 0) return say(vitals());
        if (argc > 2 && strcmp(argv[1], "--icon") == 0) return icon(@(argv[2]));
        if (argc > 2 && strcmp(argv[1], "--file") == 0) {
            NSString *said = wordsIn([NSURL fileURLWithPath:@(argv[2])], WHOLE);
            return say(said.length ? @{ @"words": said } : @{ @"problem": @"it has no words I can read" });
        }
        NSData *given = argc > 1 ? [NSData dataWithContentsOfFile:@(argv[1])] : nil;
        NSDictionary *wish = given ? [NSJSONSerialization JSONObjectWithData:given options:0 error:nil] : nil;
        if ([wish isKindOfClass:NSDictionary.class] && wish[@"mac"]) return say(vitals());
        if (![wish isKindOfClass:NSDictionary.class] || ![wish[@"folder"] isKindOfClass:NSString.class]) return say(@{ @"problem": @"no folder was named" });
        NSString *name = [wish[@"name"] isKindOfClass:NSString.class] ? wish[@"name"] : @"";
        BOOL words = [wish[@"words"] isKindOfClass:NSNumber.class] && [wish[@"words"] boolValue];
        NSURL *place = theirs(name.length ? [wish[@"folder"] stringByAppendingPathComponent:name] : wish[@"folder"]);
        if (!place) return say(@{ @"problem": @"only folders in their home that are not hidden can be read" });
        NSError *error = nil;
        if (name.length) {
            if (![place checkResourceIsReachableAndReturnError:&error]) return say(@{ @"problem": [NSString stringWithFormat:@"there is no %@ there", name] });
            NSString *said = wordsIn(place, WHOLE);
            return say(said.length ? @{ @"path": place.path, @"words": said } : @{ @"problem": [NSString stringWithFormat:@"%@ has no words to read (a picture, a film, or still in iCloud)", name] });
        }
        NSArray *keys = @[NSURLNameKey, NSURLIsDirectoryKey, NSURLIsPackageKey, NSURLFileSizeKey, NSURLContentModificationDateKey, NSURLLocalizedTypeDescriptionKey];
        NSArray<NSURL *> *all = [NSFileManager.defaultManager contentsOfDirectoryAtURL:place includingPropertiesForKeys:keys
                                                                             options:NSDirectoryEnumerationSkipsHiddenFiles error:&error];
        if (!all) return say(@{ @"problem": error.code == NSFileReadNoPermissionError
            ? @"macOS does not let kin read that folder. They can allow it in System Settings, Privacy & Security, Files & Folders, under Kin"
            : @"there is no such folder" });
        NSDate *(^changed)(NSURL *) = ^(NSURL *u) { NSDate *d = nil; [u getResourceValue:&d forKey:NSURLContentModificationDateKey error:nil]; return d ?: NSDate.distantPast; };
        all = [all sortedArrayUsingComparator:^(NSURL *a, NSURL *b) { return [changed(b) compare:changed(a)]; }];
        NSDateFormatter *day = [NSDateFormatter new];
        day.locale = [NSLocale localeWithLocaleIdentifier:@"en_US_POSIX"]; day.dateFormat = @"yyyy-MM-dd'T'HH:mm";
        NSMutableArray *files = [NSMutableArray array];
        NSUInteger said = 0;
        NSDate *by = [NSDate dateWithTimeIntervalSinceNow:COUNTING];
        for (NSURL *u in all) {
            if (files.count == FILES) break;
            NSDictionary *is = [u resourceValuesForKeys:keys error:nil];
            BOOL folder = [is[NSURLIsDirectoryKey] boolValue] && ![is[NSURLIsPackageKey] boolValue];
            // a link that leads out of what is theirs to be asked about is listed, never read
            NSURL *real = theirs(u.path);
            NSString *opening = words && !folder && real && said < OPENINGS ? wordsIn(real, OPENING) : @"";
            said += opening.length;
            [files addObject:@{ @"name": u.lastPathComponent, @"kind": folder ? @"folder" : is[NSURLLocalizedTypeDescriptionKey] ?: @"file",
                                @"size": folder && real ? @(held(real, by)) : is[NSURLFileSizeKey] ?: @0, @"changed": [day stringFromDate:changed(u)], @"words": opening }];
        }
        return say(@{ @"path": place.path, @"files": files, @"more": @(all.count - files.count) });
    }
}
