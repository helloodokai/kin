// Says when something may be waiting for kin's helpers (grow.sh): one line each time anything is put in the folders it
// is given, or in a folder inside them, and nothing while nothing is. So the helpers sleep until there is something to
// do, and start on it at once. It ends with grow.sh.
#import <Foundation/Foundation.h>
#include <fcntl.h>
#include <sys/event.h>

// each folder and those inside it, watched; one already watched is left as it is
static void watch(int queue, NSArray<NSString *> *folders, NSMutableDictionary<NSString *, NSNumber *> *watched) {
    NSMutableArray<NSString *> *all = folders.mutableCopy;
    for (NSString *f in folders) {
        for (NSString *inside in [NSFileManager.defaultManager contentsOfDirectoryAtPath:f error:nil]) [all addObject:[f stringByAppendingPathComponent:inside]];
    }
    for (NSString *f in all) {
        if (watched[f]) continue;
        int fd = open(f.fileSystemRepresentation, O_EVTONLY | O_DIRECTORY | O_CLOEXEC);
        if (fd < 0) continue;
        struct kevent put;
        EV_SET(&put, fd, EVFILT_VNODE, EV_ADD | EV_CLEAR, NOTE_WRITE | NOTE_DELETE | NOTE_RENAME, 0, (void *)CFBridgingRetain(f));
        if (kevent(queue, &put, 1, NULL, 0, NULL) == 0) watched[f] = @(fd); else close(fd);
    }
}

int changes(NSArray<NSString *> *folders) {
    int queue = kqueue();
    pid_t whose = getppid();
    struct kevent ends;
    EV_SET(&ends, whose, EVFILT_PROC, EV_ADD, NOTE_EXIT, 0, NULL);
    if (queue < 0 || whose == 1 || kevent(queue, &ends, 1, NULL, 0, NULL) != 0) return 1;
    NSMutableDictionary<NSString *, NSNumber *> *watched = NSMutableDictionary.dictionary;
    for (;;) {
        @autoreleasepool {
            // a folder made just now may have something in it already, so it says so after looking for new ones
            watch(queue, folders, watched);
            if (write(STDOUT_FILENO, "\n", 1) != 1) return 0;
            struct kevent came[32];
            int n = kevent(queue, NULL, 0, came, 32, NULL);
            if (n < 0 && errno != EINTR) return 1;
            usleep(5000);     // a file is there a moment before its words are
            for (int i = 0; i < n; i++) {
                if (came[i].filter == EVFILT_PROC) return 0;
                if (came[i].fflags & (NOTE_DELETE | NOTE_RENAME)) {
                    NSString *gone = CFBridgingRelease(came[i].udata);
                    close((int)came[i].ident);
                    [watched removeObjectForKey:gone];
                }
            }
        }
    }
}
