// a stand-in for handle.m on a journey: it answers as the Mac would and touches nothing, so no journey can quit an app of
// the person's, change their screen or sound, read their clipboard or put a file in the Trash
#import <Cocoa/Cocoa.h>
#import "../handle.h"

NSDictionary *handled(NSDictionary *wish, NSURL *(*theirs)(NSString *)) {
    NSString *what = wish[@"do"];
    if ([what isEqual:@"dark"]) return @{ @"now": @"dark", @"was": @"light" };
    if ([what isEqual:@"light"]) return @{ @"now": @"light", @"was": @"dark" };
    if ([what isEqual:@"mute"] || [what isEqual:@"unmute"]) return @{ @"now": [what isEqual:@"mute"] ? @"muted" : @"not muted", @"was": @"not muted" };
    if ([what isEqual:@"brightness"] || [what isEqual:@"volume"]) {
        double n = [wish[@"to"] doubleValue];
        return @{ @"now": @([wish[@"to"] hasPrefix:@"+"] || n < 0 ? 60 + n : n), @"was": @60 };
    }
    if ([what isEqual:@"quit"] || [what isEqual:@"hide"]) return @{ @"done": wish[@"apps"], @"stayed": @[], @"not_open": @[] };
    if ([what isEqual:@"copied"]) return @{ @"words": @"Tram 28 leaves Martim Moniz every 11 minutes. Last one 22:30." };
    if ([what isEqual:@"copy"]) return @{ @"now": @"copied" };
    if ([what isEqual:@"list_shortcuts"]) return @{ @"shortcuts": @[@"Focus on", @"Focus off", @"Lights down"] };
    if ([what isEqual:@"shortcut"]) return @{ @"ran": wish[@"name"], @"gave": @"" };
    return @{ @"done": wish[@"files"], @"not": @[] };
}
