// kin's eye for a picture: what macOS itself makes of one, on this Mac, for an app that asks (kin.see, ADR 0061): the
// lines of words in it, what it shows, faces, people, animals and codes, each with where it is. kin cannot run programs, so
// grow.sh, beside it, runs this when kin leaves a picture in seeing/. The picture never leaves the Mac.
//   kin-see FILE     prints {lines, things, faces, people, animals, codes}; places are 0 to 1 from the top left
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

int main(int argc, const char **argv) {
    @autoreleasepool {
        if (argc < 2) return 1;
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
