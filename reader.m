// kin's reader: what is in a folder of the person's, or in one file there, when they ask kin about it. It only lists and
// reads, only inside their home folder, and never what is hidden, in Library, or not on this Mac. kin cannot read outside
// its own folders, so grow.sh, beside it, runs this when kin leaves a wish in folders/. macOS asks the person itself before
// their Desktop, Documents or Downloads is read.
//   kin-read WISH      WISH is {folder, name, words}: prints {path, files: [{name, kind, size, changed, words}], more}, for one
//                      name {path, words}, or {problem}
//   kin-read --file FILE   the words in a copy of a file they dropped on kin: {words}, or {problem}
//   kin-read --icon APP   an open app's icon as pixels, for the flock to form its mark (ADR 0054)
#import <Cocoa/Cocoa.h>
#import <Quartz/Quartz.h>

static const NSUInteger FILES = 60, OPENING = 1500, OPENINGS = 24000, WHOLE = 40000;
static const long long HEAVY = 40 * 1024 * 1024;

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
        return clipped(out, most);
    }
    if ([type conformsToType:UTTypeText] && ![type conformsToType:UTTypeRTF]) {
        NSStringEncoding found;
        NSString *text = [NSString stringWithContentsOfURL:file encoding:NSUTF8StringEncoding error:nil]
            ?: [NSString stringWithContentsOfURL:file usedEncoding:&found error:nil];
        return clipped(text ?: @"", most);
    }
    if ([@[@"rtf", @"rtfd", @"doc", @"docx", @"odt"] containsObject:file.pathExtension.lowercaseString])
        return clipped([[NSAttributedString alloc] initWithURL:file options:@{} documentAttributes:nil error:nil].string ?: @"", most);
    return @"";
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
        if (argc > 2 && strcmp(argv[1], "--icon") == 0) return icon(@(argv[2]));
        if (argc > 2 && strcmp(argv[1], "--file") == 0) {
            NSString *said = wordsIn([NSURL fileURLWithPath:@(argv[2])], WHOLE);
            return say(said.length ? @{ @"words": said } : @{ @"problem": @"it has no words I can read" });
        }
        NSData *given = argc > 1 ? [NSData dataWithContentsOfFile:@(argv[1])] : nil;
        NSDictionary *wish = given ? [NSJSONSerialization JSONObjectWithData:given options:0 error:nil] : nil;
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
        for (NSURL *u in all) {
            if (files.count == FILES) break;
            NSDictionary *is = [u resourceValuesForKeys:keys error:nil];
            BOOL folder = [is[NSURLIsDirectoryKey] boolValue] && ![is[NSURLIsPackageKey] boolValue];
            // a link that leads out of what is theirs to be asked about is listed, never read
            NSURL *real = theirs(u.path);
            NSString *opening = words && !folder && real && said < OPENINGS ? wordsIn(real, OPENING) : @"";
            said += opening.length;
            [files addObject:@{ @"name": u.lastPathComponent, @"kind": folder ? @"folder" : is[NSURLLocalizedTypeDescriptionKey] ?: @"file",
                                @"size": is[NSURLFileSizeKey] ?: @0, @"changed": [day stringFromDate:changed(u)], @"words": opening }];
        }
        return say(@{ @"path": place.path, @"files": files, @"more": @(all.count - files.count) });
    }
}
