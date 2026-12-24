// kin's eye for a picture: what macOS itself makes of one, on this Mac, for an app that asks (kin.see, ADR 0061): the
// lines of words in it, what it shows, faces, people, animals and codes, each with where it is. kin cannot run programs, so
// grow.sh, beside it, runs this when kin leaves a picture in seeing/. The picture never leaves the Mac.
//   kin-see FILE     prints {lines, things, faces, people, animals, codes}; places are 0 to 1 from the top left
//   kin-see --lift FILE  prints {picture}: what stands out in it, lifted off its background, for the flock to form (ADR 0074)
//   kin-see --ready  looks at nothing, so macOS gets its models ready: a new kin's first look can take it a minute
#import <Foundation/Foundation.h>
#import <Vision/Vision.h>
#import <CoreImage/CoreImage.h>

static const float SURE = 0.3;      // a thing seen with less than this is a guess, and is left out

static NSMutableDictionary *place(CGRect r) {
    return [@{ @"x": @(r.origin.x), @"y": @(1 - r.origin.y - r.size.height), @"w": @(r.size.width), @"h": @(r.size.height) } mutableCopy];
}
static NSArray *each(NSArray *found, id (^say)(id)) {
    NSMutableArray *out = [NSMutableArray array];
    for (id f in found) { id s = say(f); if (s) [out addObject:s]; }
    return out;
}

// what stands out in a picture, off its background and small enough for the flock, as a data: address; "" when nothing does.
// One already cut out (a logo, a drawing with nothing behind it) is as it is
static const CGFloat ACROSS = 480;
static BOOL cutOut(CGImageRef i) {
    CGImageAlphaInfo a = CGImageGetAlphaInfo(i);
    if (a == kCGImageAlphaNone || a == kCGImageAlphaNoneSkipLast || a == kCGImageAlphaNoneSkipFirst) return NO;
    unsigned char p[16 * 16 * 4] = {0};
    CGColorSpaceRef rgb = CGColorSpaceCreateDeviceRGB();
    CGContextRef c = CGBitmapContextCreate(p, 16, 16, 8, 64, rgb, (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
    CGContextDrawImage(c, CGRectMake(0, 0, 16, 16), i);
    int clear = 0;
    for (int k = 0; k < 256; k++) clear += p[k * 4 + 3] < 30;
    CGContextRelease(c); CGColorSpaceRelease(rgb);
    return clear > 25;
}
static NSString *lifted(NSString *path) {
    CIContext *draw = [CIContext context];
    CIImage *whole = [CIImage imageWithContentsOfURL:[NSURL fileURLWithPath:path] options:@{ kCIImageApplyOrientationProperty: @YES }];
    if (!whole) return @"";
    CGImageRef flat = [draw createCGImage:whole fromRect:whole.extent];
    if (!flat) return @"";
    CIImage *out = cutOut(flat) ? whole : nil;
    if (!out) {
        VNImageRequestHandler *picture = [[VNImageRequestHandler alloc] initWithCGImage:flat options:@{}];
        VNGenerateForegroundInstanceMaskRequest *stands = [VNGenerateForegroundInstanceMaskRequest new];
        VNInstanceMaskObservation *found = [picture performRequests:@[stands] error:nil] ? stands.results.firstObject : nil;
        // of several things apart from each other, the largest: one was asked for
        NSIndexSet *which = found.allInstances;
        if (which.count > 1) {
            CVPixelBufferRef map = found.instanceMask;
            CVPixelBufferLockBaseAddress(map, kCVPixelBufferLock_ReadOnly);
            size_t many[256] = {0}, w = CVPixelBufferGetWidth(map), h = CVPixelBufferGetHeight(map), row = CVPixelBufferGetBytesPerRow(map), most = 0;
            const unsigned char *at = CVPixelBufferGetBaseAddress(map);
            for (size_t y = 0; y < h; y++) for (size_t x = 0; x < w; x++) many[at[y * row + x]]++;
            for (size_t k = 1; k < 256; k++) if (many[k] > (most ? many[most] : 0)) most = k;
            CVPixelBufferUnlockBaseAddress(map, kCVPixelBufferLock_ReadOnly);
            if (most) which = [NSIndexSet indexSetWithIndex:most];
        }
        CVPixelBufferRef only = found ? [found generateMaskedImageOfInstances:which fromRequestHandler:picture croppedToInstancesExtent:YES error:nil] : NULL;
        if (only) { out = [CIImage imageWithCVPixelBuffer:only]; CVPixelBufferRelease(only); }
    }
    CGImageRelease(flat);
    if (!out) return @"";
    CGFloat s = MIN(1, ACROSS / MAX(out.extent.size.width, out.extent.size.height));
    out = [out imageByApplyingFilter:@"CILanczosScaleTransform" withInputParameters:@{ kCIInputScaleKey: @(s) }];
    CGColorSpaceRef srgb = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    NSData *png = [draw PNGRepresentationOfImage:out format:kCIFormatRGBA8 colorSpace:srgb options:@{}];
    CGColorSpaceRelease(srgb);
    return png ? [@"data:image/png;base64," stringByAppendingString:[png base64EncodedStringWithOptions:0]] : @"";
}

int main(int argc, const char **argv) {
    @autoreleasepool {
        if (argc < 2) return 1;
        if (!strcmp(argv[1], "--lift")) {
            NSString *only = argc > 2 ? lifted(@(argv[2])) : @"";
            NSDictionary *said = only.length ? @{ @"picture": only } : @{ @"problem": @"nothing in it stands out" };
            [NSFileHandle.fileHandleWithStandardOutput writeData:[NSJSONSerialization dataWithJSONObject:said options:NSJSONWritingWithoutEscapingSlashes error:nil]];
            return 0;
        }
        VNRecognizeTextRequest *words = [VNRecognizeTextRequest new];
        words.recognitionLevel = VNRequestTextRecognitionLevelAccurate;
        words.usesLanguageCorrection = YES;
        words.automaticallyDetectsLanguage = YES;
        VNClassifyImageRequest *things = [VNClassifyImageRequest new];
        VNDetectFaceRectanglesRequest *faces = [VNDetectFaceRectanglesRequest new];
        VNDetectHumanRectanglesRequest *people = [VNDetectHumanRectanglesRequest new];
        people.upperBodyOnly = NO;
        VNRecognizeAnimalsRequest *animals = [VNRecognizeAnimalsRequest new];
        VNDetectBarcodesRequest *codes = [VNDetectBarcodesRequest new];
        NSError *why = nil;
        VNImageRequestHandler *picture = strcmp(argv[1], "--ready")
            ? [[VNImageRequestHandler alloc] initWithURL:[NSURL fileURLWithPath:@(argv[1])] options:@{}]
            : [[VNImageRequestHandler alloc] initWithCIImage:[[CIImage imageWithColor:CIColor.whiteColor] imageByCroppingToRect:CGRectMake(0, 0, 256, 256)] options:@{}];
        if (![picture performRequests:@[words, things, faces, people, animals, codes] error:&why]) {
            fprintf(stderr, "%s\n", why.localizedDescription.UTF8String);
            return 1;
        }
        NSDictionary *seen = @{
            // a line of words, how sure of it, and where each word in it is
            @"lines": each(words.results, ^id(VNRecognizedTextObservation *o) {
                VNRecognizedText *t = [o topCandidates:1].firstObject;
                if (!t) return nil;
                NSMutableDictionary *d = place(o.boundingBox);
                d[@"text"] = t.string;
                d[@"sure"] = @(t.confidence);
                NSMutableArray *inIt = [NSMutableArray array];
                [t.string enumerateSubstringsInRange:NSMakeRange(0, t.string.length) options:NSStringEnumerationByWords
                                          usingBlock:^(NSString *w, NSRange at, NSRange around, BOOL *stop) {
                    VNRectangleObservation *box = [t boundingBoxForRange:at error:nil];
                    if (!box) return;
                    NSMutableDictionary *p = place(box.boundingBox);
                    p[@"text"] = w;
                    [inIt addObject:p];
                }];
                d[@"words"] = inIt;
                return d;
            }),
            @"things": each(things.results, ^id(VNClassificationObservation *o) {
                return o.confidence < SURE ? nil : @{ @"name": [o.identifier stringByReplacingOccurrencesOfString:@"_" withString:@" "], @"sure": @(o.confidence) };
            }),
            @"faces": each(faces.results, ^id(VNFaceObservation *o) { return place(o.boundingBox); }),
            @"people": each(people.results, ^id(VNHumanObservation *o) { return place(o.boundingBox); }),
            @"animals": each(animals.results, ^id(VNRecognizedObjectObservation *o) {
                NSMutableDictionary *d = place(o.boundingBox);
                d[@"name"] = o.labels.firstObject.identifier.lowercaseString ?: @"animal";
                return d;
            }),
            @"codes": each(codes.results, ^id(VNBarcodeObservation *o) {
                NSMutableDictionary *d = place(o.boundingBox);
                d[@"text"] = o.payloadStringValue ?: @"";
                return d;
            }),
        };
        NSData *out = [NSJSONSerialization dataWithJSONObject:seen options:0 error:nil];
        [NSFileHandle.fileHandleWithStandardOutput writeData:out];
    }
    return 0;
}
