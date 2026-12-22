// kin's speller: what macOS's own spelling checker makes of the words in a file, in the languages this Mac is set to.
// It says what it found, and kin decides what to put right (spelling.vow). kin cannot run programs, so grow.sh, beside
// it, runs this when kin leaves words in spelling/. They never leave the Mac.
//   kin-spell FILE      prints [{at, length, word, token, fix, guesses, unfinished}], places counted as the page counts
#import <Cocoa/Cocoa.h>

int main(int argc, const char **argv) {
    @autoreleasepool {
        NSString *text = argc > 1 ? [NSString stringWithContentsOfFile:@(argv[1]) encoding:NSUTF8StringEncoding error:nil] : nil;
        if (!text) return 1;
        NSSpellChecker *checker = NSSpellChecker.sharedSpellChecker;
        NSString *language = checker.language;
        NSCharacterSet *gap = NSCharacterSet.whitespaceAndNewlineCharacterSet;
        NSMutableArray *found = [NSMutableArray array];
        NSArray *results = [checker checkString:text range:NSMakeRange(0, text.length)
                                          types:NSTextCheckingTypeSpelling | NSTextCheckingTypeCorrection
                                        options:nil inSpellDocumentWithTag:0 orthography:nil wordCount:nil];
        for (NSTextCheckingResult *r in results) {
            NSRange at = r.range;
            if (at.length == 0 || NSMaxRange(at) > text.length) continue;
            // the whole run of letters it sits in, spaces to spaces: an address or a file name is not a word
            NSUInteger from = at.location, to = NSMaxRange(at);
            while (from > 0 && ![gap characterIsMember:[text characterAtIndex:from - 1]]) from--;
            while (to < text.length && ![gap characterIsMember:[text characterAtIndex:to]]) to++;
            NSString *fix = r.replacementString ?: [checker correctionForWordRange:at inString:text language:language inSpellDocumentWithTag:0];
            NSArray *guesses = [checker guessesForWordRange:at inString:text language:language inSpellDocumentWithTag:0];
            // the word they stopped in the middle of, when it begins others, may only be unfinished
            BOOL unfinished = NSMaxRange(at) == text.length &&
                [checker completionsForPartialWordRange:at inString:text language:language inSpellDocumentWithTag:0].count > 0;
            [found addObject:@{ @"at": @(at.location), @"length": @(at.length), @"word": [text substringWithRange:at],
                                @"token": [text substringWithRange:NSMakeRange(from, to - from)], @"fix": fix ?: @"",
                                @"guesses": guesses ?: @[], @"unfinished": @(unfinished) }];
        }
        NSData *out = [NSJSONSerialization dataWithJSONObject:found options:0 error:nil];
        [NSFileHandle.fileHandleWithStandardOutput writeData:out];
    }
    return 0;
}
