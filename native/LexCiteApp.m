#import <Cocoa/Cocoa.h>
#import <QuartzCore/QuartzCore.h>
#import <WebKit/WebKit.h>
#import <objc/message.h>

// Runtime helpers for macOS 26+ Liquid Glass APIs so this file compiles cleanly on macOS 14/15/26 SDKs
static inline void LexSetIntegerProp(id obj, SEL sel, NSInteger val) {
    if (obj && [obj respondsToSelector:sel]) {
        ((void (*)(id, SEL, NSInteger))objc_msgSend)(obj, sel, val);
    }
}
static inline void LexSetFloatProp(id obj, SEL sel, CGFloat val) {
    if (obj && [obj respondsToSelector:sel]) {
        ((void (*)(id, SEL, CGFloat))objc_msgSend)(obj, sel, val);
    }
}
static inline void LexSetObjectProp(id obj, SEL sel, id val) {
    if (obj && [obj respondsToSelector:sel]) {
        ((void (*)(id, SEL, id))objc_msgSend)(obj, sel, val);
    }
}

static NSInteger const kDefaultHttpPort = 38480;

static NSToolbarItemIdentifier const kToolbarLeadingSpacerId = @"LexCiteToolbarLeadingSpacer";
static NSToolbarItemIdentifier const kToolbarTabsId          = @"LexCiteToolbarTabs";
static NSToolbarItemIdentifier const kToolbarNewId           = @"LexCiteToolbarNew";
static NSToolbarItemIdentifier const kToolbarMagicId         = @"LexCiteToolbarMagic";
static NSToolbarItemIdentifier const kToolbarImportPdfId     = @"LexCiteToolbarImportPdf";
static NSToolbarItemIdentifier const kToolbarPdfsId          = @"LexCiteToolbarPdfs";
static NSToolbarItemIdentifier const kToolbarExportId    = @"LexCiteToolbarExport";
static NSToolbarItemIdentifier const kToolbarInspectorId = @"LexCiteToolbarInspector";

@interface LexCiteAppDelegate : NSObject <
    NSApplicationDelegate,
    NSWindowDelegate,
    WKUIDelegate,
    WKNavigationDelegate,
    WKDownloadDelegate,
    WKScriptMessageHandler,
    NSToolbarDelegate
>
@property (strong) NSWindow *window;
@property (strong) NSVisualEffectView *vibrancyView;
@property (strong) NSView *sidebarGlassView;     // NSGlassEffectView (Clear) on macOS 26+
@property (strong) NSView *sidebarPillGlassView; // Real native sliding Liquid Glass active pill
@property (strong) WKWebView *webView;
@property (strong) NSTask *serverTask;
@property (assign) BOOL ownsServer;
@property (assign) NSInteger activeHttpPort;
@property (assign) NSInteger studioLoadRetries;

// Native toolbar controls
@property (strong) NSView *leadingSpacerView;
@property (strong) NSLayoutConstraint *leadingSpacerWidthConstraint;
@property (strong) NSSegmentedControl *viewTabsControl;
@property (strong) NSLayoutConstraint *tabsWidthConstraint;
@property (strong) NSToolbarItem *addSourceItem;
@property (strong) NSToolbarItem *magicWandItem;
@property (strong) NSToolbarItem *importPdfItem;
@property (strong) NSToolbarItem *pdfsItem;
@property (strong) NSToolbarItem *inspectorItem;
@property (strong) NSMenuItem *appearanceSystemItem;
@property (strong) NSMenuItem *appearanceLightItem;
@property (strong) NSMenuItem *appearanceDarkItem;

// Live pane geometry synced from web layout
@property (assign) BOOL sidebarVisible;
@property (assign) CGFloat sidebarWidth;
@property (assign) CGFloat midLeft;
@property (assign) CGFloat midWidth;
@property (assign) BOOL hasPillRect;
@property (assign) NSRect lastPillWebRect; // {x, y_from_top, w, h}
@property (copy)   NSString *activeView;
@property (assign) NSInteger pdfCount;
@property (assign) NSInteger lintCount;
@property (assign) BOOL magicOpen;
@property (assign) BOOL inspectorOpen;
@end

@implementation LexCiteAppDelegate

- (instancetype)init {
    self = [super init];
    if (self) {
        _sidebarVisible = YES;
        _sidebarWidth = 224.0;
        _midLeft = 225.0;
        _midWidth = 750.0;
        _activeView = @"library";
        _inspectorOpen = YES;
    }
    return self;
}

#pragma mark - Server Discovery & Lifecycle

- (NSString *)resolveAppRoot {
    NSString *envRoot = NSProcessInfo.processInfo.environment[@"LEXCITE_ROOT"];
    NSFileManager *fm = [NSFileManager defaultManager];
    if (envRoot.length > 0 && [fm fileExistsAtPath:[envRoot stringByAppendingPathComponent:@"server/server.mjs"]]) {
        return envRoot;
    }
    NSString *bundlePath = [NSBundle mainBundle].bundlePath;
    NSString *parentDir = [bundlePath stringByDeletingLastPathComponent];
    if ([fm fileExistsAtPath:[parentDir stringByAppendingPathComponent:@"server/server.mjs"]]) {
        return parentDir;
    }
    NSString *bundled = [bundlePath stringByAppendingPathComponent:@"Contents/Resources/lexcite"];
    if ([fm fileExistsAtPath:[bundled stringByAppendingPathComponent:@"server/server.mjs"]]) {
        return bundled;
    }
    return parentDir;
}

- (NSInteger)readRuntimeHttpPort {
    NSString *dataDir = NSProcessInfo.processInfo.environment[@"LEXCITE_DATA_DIR"];
    if (dataDir.length == 0) {
        dataDir = [NSHomeDirectory() stringByAppendingPathComponent:@".lexcite"];
    }
    NSString *rtPath = [dataDir stringByAppendingPathComponent:@"runtime.json"];
    NSData *raw = [NSData dataWithContentsOfFile:rtPath];
    if (raw) {
        NSDictionary *obj = [NSJSONSerialization JSONObjectWithData:raw options:0 error:nil];
        if ([obj isKindOfClass:[NSDictionary class]] && [obj[@"httpPort"] isKindOfClass:[NSNumber class]]) {
            NSInteger p = [obj[@"httpPort"] integerValue];
            if (p > 0) return p;
        }
    }
    NSString *envPort = NSProcessInfo.processInfo.environment[@"LEXCITE_HTTP_PORT"];
    if (envPort.integerValue > 0) return envPort.integerValue;
    return kDefaultHttpPort;
}

- (BOOL)isServerHealthyOnPort:(NSInteger)port {
    NSURL *url = [NSURL URLWithString:[NSString stringWithFormat:@"http://127.0.0.1:%ld/api/health", (long)port]];
    NSMutableURLRequest *req = [NSMutableURLRequest requestWithURL:url
                                                       cachePolicy:NSURLRequestReloadIgnoringLocalCacheData
                                                   timeoutInterval:0.5];
    dispatch_semaphore_t sem = dispatch_semaphore_create(0);
    __block BOOL ok = NO;
    [[[NSURLSession sharedSession] dataTaskWithRequest:req completionHandler:^(NSData *data, NSURLResponse *resp, NSError *err) {
        if (!err && [(NSHTTPURLResponse *)resp statusCode] == 200) ok = YES;
        dispatch_semaphore_signal(sem);
    }] resume];
    dispatch_semaphore_wait(sem, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.6 * NSEC_PER_SEC)));
    return ok;
}

- (NSString *)findNodeBinary {
    NSFileManager *fm = [NSFileManager defaultManager];
    // 1. Prefer bundled Node.js inside LexCite.app (zero-setup release distribution!)
    NSString *bundledNode = [[NSBundle mainBundle].bundlePath stringByAppendingPathComponent:@"Contents/Resources/node/bin/node"];
    if ([fm isExecutableFileAtPath:bundledNode]) return bundledNode;

    NSArray<NSString *> *candidates = @[
        @"/opt/homebrew/bin/node",
        @"/usr/local/bin/node",
        @"/usr/bin/node"
    ];
    for (NSString *p in candidates) {
        if ([fm isExecutableFileAtPath:p]) return p;
    }

    // Fallback: check nvm installs if present
    NSString *nvmDir = [NSHomeDirectory() stringByAppendingPathComponent:@".nvm/versions/node"];
    NSArray<NSString *> *versions = [[fm contentsOfDirectoryAtPath:nvmDir error:nil]
        sortedArrayUsingSelector:@selector(localizedStandardCompare:)];
    for (NSString *v in [versions reverseObjectEnumerator]) {
        NSString *p = [[nvmDir stringByAppendingPathComponent:v] stringByAppendingPathComponent:@"bin/node"];
        if ([fm isExecutableFileAtPath:p]) return p;
    }

    return @"/usr/local/bin/node";
}

- (void)ensureServerRunning:(void (^)(void))readyBlock {
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
        NSInteger port = [self readRuntimeHttpPort];
        if ([self isServerHealthyOnPort:port]) {
            self.activeHttpPort = port;
        } else {
            NSString *appRoot = [self resolveAppRoot];
            NSTask *task = [[NSTask alloc] init];
            task.executableURL = [NSURL fileURLWithPath:[self findNodeBinary]];
            task.arguments = @[[appRoot stringByAppendingPathComponent:@"server/server.mjs"]];
            task.currentDirectoryURL = [NSURL fileURLWithPath:appRoot];
            NSMutableDictionary *env = [NSProcessInfo.processInfo.environment mutableCopy];
            env[@"PATH"] = @"/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin";
            task.environment = env;
            task.standardOutput = [NSFileHandle fileHandleWithNullDevice];
            task.standardError = [NSFileHandle fileHandleWithNullDevice];
            NSError *err = nil;
            if ([task launchAndReturnError:&err]) {
                self.serverTask = task;
                self.ownsServer = YES;
            }
            for (int i = 0; i < 100; i++) {
                NSInteger candidatePort = [self readRuntimeHttpPort];
                if ([self isServerHealthyOnPort:candidatePort]) {
                    self.activeHttpPort = candidatePort;
                    break;
                }
                [NSThread sleepForTimeInterval:0.25];
            }
            if (self.activeHttpPort <= 0) self.activeHttpPort = [self readRuntimeHttpPort];
        }
        dispatch_async(dispatch_get_main_queue(), readyBlock);
    });
}

#pragma mark - Native Menu Bar

- (NSMenu *)buildExportSubmenu {
    NSMenu *menu = [[NSMenu alloc] initWithTitle:@"Export"];

    NSMenuItem *jsonItem = [[NSMenuItem alloc] initWithTitle:@"LexCite Backup (.json)" action:@selector(exportFromMenu:) keyEquivalent:@""];
    jsonItem.target = self;
    jsonItem.representedObject = @"json";
    [menu addItem:jsonItem];

    [menu addItem:[NSMenuItem separatorItem]];

    NSMenuItem *bibItem = [[NSMenuItem alloc] initWithTitle:@"BibTeX (.bib)" action:@selector(exportFromMenu:) keyEquivalent:@""];
    bibItem.target = self;
    bibItem.representedObject = @"bibtex";
    [menu addItem:bibItem];

    NSMenuItem *risItem = [[NSMenuItem alloc] initWithTitle:@"RIS — Zotero / EndNote (.ris)" action:@selector(exportFromMenu:) keyEquivalent:@""];
    risItem.target = self;
    risItem.representedObject = @"ris";
    [menu addItem:risItem];

    NSMenuItem *cslItem = [[NSMenuItem alloc] initWithTitle:@"CSL-JSON (.json)" action:@selector(exportFromMenu:) keyEquivalent:@""];
    cslItem.target = self;
    cslItem.representedObject = @"csl";
    [menu addItem:cslItem];

    return menu;
}

- (void)buildMainMenu {
    NSMenu *mainMenu = [[NSMenu alloc] init];

    // App menu
    NSMenuItem *appItem = [[NSMenuItem alloc] init];
    [mainMenu addItem:appItem];
    NSMenu *appMenu = [[NSMenu alloc] initWithTitle:@"LexCite"];
    NSMenuItem *aboutItem = [[NSMenuItem alloc] initWithTitle:@"About LexCite" action:@selector(menuOpenAbout:) keyEquivalent:@""];
    aboutItem.target = self;
    [appMenu addItem:aboutItem];
    NSMenuItem *updateItem = [[NSMenuItem alloc] initWithTitle:@"Check for Updates…" action:@selector(menuCheckForUpdates:) keyEquivalent:@""];
    updateItem.target = self;
    [appMenu addItem:updateItem];
    [appMenu addItem:[NSMenuItem separatorItem]];
    [appMenu addItemWithTitle:@"Hide LexCite" action:@selector(hide:) keyEquivalent:@"h"];
    NSMenuItem *hideOthers = [appMenu addItemWithTitle:@"Hide Others" action:@selector(hideOtherApplications:) keyEquivalent:@"h"];
    hideOthers.keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagOption;
    [appMenu addItemWithTitle:@"Show All" action:@selector(unhideAllApplications:) keyEquivalent:@""];
    [appMenu addItem:[NSMenuItem separatorItem]];
    [appMenu addItemWithTitle:@"Quit LexCite" action:@selector(terminate:) keyEquivalent:@"q"];
    [appItem setSubmenu:appMenu];

    // File menu
    NSMenuItem *fileItem = [[NSMenuItem alloc] init];
    [mainMenu addItem:fileItem];
    NSMenu *fileMenu = [[NSMenu alloc] initWithTitle:@"File"];
    NSMenuItem *newItem = [[NSMenuItem alloc] initWithTitle:@"New Source" action:@selector(toolbarNewSource:) keyEquivalent:@"n"];
    newItem.target = self;
    [fileMenu addItem:newItem];

    NSMenuItem *magicItem = [[NSMenuItem alloc] initWithTitle:@"Quick Paste (Magic Wand)" action:@selector(toolbarToggleMagic:) keyEquivalent:@"k"];
    magicItem.target = self;
    [fileMenu addItem:magicItem];

    NSMenuItem *importPdfItem = [[NSMenuItem alloc] initWithTitle:@"Import PDF…" action:@selector(menuImportPdf:) keyEquivalent:@"i"];
    importPdfItem.keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagShift;
    importPdfItem.target = self;
    [fileMenu addItem:importPdfItem];

    [fileMenu addItem:[NSMenuItem separatorItem]];
    NSMenuItem *exportMenuItem = [[NSMenuItem alloc] initWithTitle:@"Export Library" action:nil keyEquivalent:@""];
    exportMenuItem.submenu = [self buildExportSubmenu];
    [fileMenu addItem:exportMenuItem];
    [fileMenu addItem:[NSMenuItem separatorItem]];
    NSMenuItem *wordInstallItem = [[NSMenuItem alloc] initWithTitle:@"Install Microsoft Word Add-in…" action:@selector(menuInstallWord:) keyEquivalent:@""];
    wordInstallItem.target = self;
    [fileMenu addItem:wordInstallItem];
    [fileItem setSubmenu:fileMenu];

    // Edit menu
    NSMenuItem *editItem = [[NSMenuItem alloc] init];
    [mainMenu addItem:editItem];
    NSMenu *editMenu = [[NSMenu alloc] initWithTitle:@"Edit"];
    [editMenu addItemWithTitle:@"Undo" action:@selector(undo:) keyEquivalent:@"z"];
    [editMenu addItemWithTitle:@"Redo" action:@selector(redo:) keyEquivalent:@"Z"];
    [editMenu addItem:[NSMenuItem separatorItem]];
    [editMenu addItemWithTitle:@"Cut" action:@selector(cut:) keyEquivalent:@"x"];
    [editMenu addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"];
    [editMenu addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"];
    [editMenu addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];
    [editMenu addItem:[NSMenuItem separatorItem]];
    NSMenuItem *findItem = [[NSMenuItem alloc] initWithTitle:@"Find in Library…" action:@selector(menuFocusSearch:) keyEquivalent:@"f"];
    findItem.target = self;
    [editMenu addItem:findItem];
    [editItem setSubmenu:editMenu];

    // View menu
    NSMenuItem *viewItem = [[NSMenuItem alloc] init];
    [mainMenu addItem:viewItem];
    NSMenu *viewMenu = [[NSMenu alloc] initWithTitle:@"View"];

    NSArray<NSArray<NSString *> *> *viewShortcuts = @[
        @[@"Library",    @"library", @"1"],
        @[@"Essay",      @"essay",   @"2"],
        @[@"Linter",     @"linter",  @"3"],
        @[@"Word Setup", @"word",    @"4"],
        @[@"PDF Reader", @"pdfs",    @"5"]
    ];
    for (NSArray<NSString *> *entry in viewShortcuts) {
        NSMenuItem *mi = [[NSMenuItem alloc] initWithTitle:entry[0] action:@selector(menuSwitchView:) keyEquivalent:entry[2]];
        mi.target = self;
        mi.representedObject = entry[1];
        [viewMenu addItem:mi];
    }

    [viewMenu addItem:[NSMenuItem separatorItem]];
    NSMenuItem *inspItem = [[NSMenuItem alloc] initWithTitle:@"Toggle Inspector" action:@selector(toolbarToggleInspector:) keyEquivalent:@"i"];
    inspItem.keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagOption;
    inspItem.target = self;
    [viewMenu addItem:inspItem];

    // Appearance submenu
    NSMenuItem *appSubItem = [[NSMenuItem alloc] initWithTitle:@"Appearance" action:nil keyEquivalent:@""];
    NSMenu *appSubMenu = [[NSMenu alloc] initWithTitle:@"Appearance"];
    self.appearanceSystemItem = [[NSMenuItem alloc] initWithTitle:@"Match System" action:@selector(setAppearanceMode:) keyEquivalent:@""];
    self.appearanceSystemItem.target = self;
    self.appearanceSystemItem.representedObject = @"system";
    self.appearanceLightItem = [[NSMenuItem alloc] initWithTitle:@"Light" action:@selector(setAppearanceMode:) keyEquivalent:@""];
    self.appearanceLightItem.target = self;
    self.appearanceLightItem.representedObject = @"light";
    self.appearanceDarkItem = [[NSMenuItem alloc] initWithTitle:@"Dark" action:@selector(setAppearanceMode:) keyEquivalent:@""];
    self.appearanceDarkItem.target = self;
    self.appearanceDarkItem.representedObject = @"dark";
    [appSubMenu addItem:self.appearanceSystemItem];
    [appSubMenu addItem:self.appearanceLightItem];
    [appSubMenu addItem:self.appearanceDarkItem];
    appSubItem.submenu = appSubMenu;
    [viewMenu addItem:appSubItem];

    [viewMenu addItem:[NSMenuItem separatorItem]];
    NSMenuItem *reloadItem = [[NSMenuItem alloc] initWithTitle:@"Reload" action:@selector(reloadPage:) keyEquivalent:@"r"];
    reloadItem.target = self;
    [viewMenu addItem:reloadItem];
    [viewMenu addItem:[NSMenuItem separatorItem]];
    NSMenuItem *fsItem = [[NSMenuItem alloc] initWithTitle:@"Enter Full Screen" action:@selector(toggleFullScreen:) keyEquivalent:@"f"];
    fsItem.keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagControl;
    [viewMenu addItem:fsItem];
    [viewItem setSubmenu:viewMenu];

    // Window menu
    NSMenuItem *winItem = [[NSMenuItem alloc] init];
    [mainMenu addItem:winItem];
    NSMenu *winMenu = [[NSMenu alloc] initWithTitle:@"Window"];
    [winMenu addItemWithTitle:@"Minimize" action:@selector(performMiniaturize:) keyEquivalent:@"m"];
    [winMenu addItemWithTitle:@"Zoom" action:@selector(performZoom:) keyEquivalent:@""];
    [winMenu addItemWithTitle:@"Close Window" action:@selector(performClose:) keyEquivalent:@"w"];
    [winItem setSubmenu:winMenu];

    [NSApp setMainMenu:mainMenu];
    [NSApp setWindowsMenu:winMenu];
}

- (void)applySavedAppearance {
    NSString *mode = [[NSUserDefaults standardUserDefaults] stringForKey:@"LexCiteAppearance"] ?: @"system";
    [self applyAppearanceString:mode];
}

- (void)applyAppearanceString:(NSString *)mode {
    if ([mode isEqualToString:@"light"]) {
        self.window.appearance = [NSAppearance appearanceNamed:NSAppearanceNameAqua];
    } else if ([mode isEqualToString:@"dark"]) {
        self.window.appearance = [NSAppearance appearanceNamed:NSAppearanceNameDarkAqua];
    } else {
        self.window.appearance = nil; // Match macOS System appearance dynamically
        mode = @"system";
    }
    self.appearanceSystemItem.state = [mode isEqualToString:@"system"] ? NSControlStateValueOn : NSControlStateValueOff;
    self.appearanceLightItem.state  = [mode isEqualToString:@"light"]  ? NSControlStateValueOn : NSControlStateValueOff;
    self.appearanceDarkItem.state   = [mode isEqualToString:@"dark"]   ? NSControlStateValueOn : NSControlStateValueOff;
    [[NSUserDefaults standardUserDefaults] setObject:mode forKey:@"LexCiteAppearance"];
}

- (void)setAppearanceMode:(NSMenuItem *)sender {
    NSString *mode = [sender.representedObject isKindOfClass:[NSString class]] ? sender.representedObject : @"system";
    [self applyAppearanceString:mode];
}

#pragma mark - Native Liquid Glass Sidebar & Topbar Geometry

- (CGFloat)currentTopbarHeight {
    if (!self.window || !self.window.contentView) return 52.0;
    CGFloat fullH = self.window.contentView.bounds.size.height;
    CGFloat layoutH = self.window.contentLayoutRect.size.height;
    CGFloat diff = fullH - layoutH;
    return (diff >= 32.0 && diff <= 90.0) ? diff : 52.0;
}

- (void)syncTopbarMetricsToWeb {
    if (!self.webView) return;
    CGFloat h = [self currentTopbarHeight];
    NSString *js = [NSString stringWithFormat:@"document.documentElement.style.setProperty('--native-topbar-h','%.1fpx');", h];
    [self.webView evaluateJavaScript:js completionHandler:nil];
}

- (void)layoutSidebarGlassAnimated:(BOOL)animated {
    if (!self.sidebarGlassView || !self.vibrancyView) return;
    NSRect b = self.vibrancyView.bounds;
    CGFloat inset = 8.0;
    CGFloat w = MAX(144.0, self.sidebarWidth - inset - 4.0);
    CGFloat h = MAX(120.0, b.size.height - inset * 2.0);
    NSRect targetFrame = NSMakeRect(inset, inset, w, h);

    if (animated) {
        [NSAnimationContext runAnimationGroup:^(NSAnimationContext *ctx) {
            ctx.duration = 0.16;
            self.sidebarGlassView.animator.frame = targetFrame;
            self.sidebarGlassView.animator.alphaValue = self.sidebarVisible ? 1.0 : 0.0;
        } completionHandler:^{
            self.sidebarGlassView.hidden = !self.sidebarVisible;
        }];
    } else {
        self.sidebarGlassView.hidden = !self.sidebarVisible;
        self.sidebarGlassView.alphaValue = self.sidebarVisible ? 1.0 : 0.0;
        self.sidebarGlassView.frame = targetFrame;
    }
    [self layoutSidebarActivePillAnimated:NO];
}

- (void)layoutSidebarActivePillAnimated:(BOOL)animated {
    if (!self.sidebarPillGlassView || !self.sidebarGlassView || !self.vibrancyView) return;
    if (!self.sidebarVisible || !self.hasPillRect || self.lastPillWebRect.size.width < 10.0 || self.lastPillWebRect.size.height < 10.0) {
        self.sidebarPillGlassView.hidden = YES;
        self.sidebarPillGlassView.alphaValue = 0.0;
        return;
    }
    NSRect winB = self.vibrancyView.bounds;
    NSRect sbF = self.sidebarGlassView.frame;
    CGFloat topbarH = [self currentTopbarHeight];

    // Convert DOM viewport rect (top-left origin) -> AppKit sidebar local rect (bottom-left origin)
    CGFloat appKitY = winB.size.height - self.lastPillWebRect.origin.y - self.lastPillWebRect.size.height;
    CGFloat localX = self.lastPillWebRect.origin.x - sbF.origin.x;
    CGFloat localY = appKitY - sbF.origin.y;
    CGFloat localW = self.lastPillWebRect.size.width;
    CGFloat localH = self.lastPillWebRect.size.height;

    // Hide cleanly if scrolled above the traffic-light header or below the sidebar bottom
    BOOL clippedOut = (self.lastPillWebRect.origin.y < topbarH - 6.0) || (localY + localH < 4.0) || (localY > sbF.size.height - 4.0);
    if (clippedOut) {
        self.sidebarPillGlassView.alphaValue = 0.0;
        self.sidebarPillGlassView.hidden = YES;
        return;
    }

    NSRect targetLocal = NSMakeRect(localX, localY, localW, localH);
    Class glassCls = NSClassFromString(@"NSGlassEffectView");
    if (glassCls && [self.sidebarPillGlassView isKindOfClass:glassCls]) {
        LexSetFloatProp(self.sidebarPillGlassView, @selector(setCornerRadius:), localH * 0.5);
    } else if (self.sidebarPillGlassView.layer) {
        self.sidebarPillGlassView.layer.cornerRadius = localH * 0.5;
    }

    BOOL wasHidden = self.sidebarPillGlassView.hidden || self.sidebarPillGlassView.alphaValue < 0.1;
    self.sidebarPillGlassView.hidden = NO;
    if (animated && !wasHidden) {
        [NSAnimationContext runAnimationGroup:^(NSAnimationContext *ctx) {
            ctx.duration = 0.22;
            ctx.timingFunction = [CAMediaTimingFunction functionWithName:kCAMediaTimingFunctionEaseOut];
            self.sidebarPillGlassView.animator.frame = targetLocal;
            self.sidebarPillGlassView.animator.alphaValue = 1.0;
        }];
    } else {
        self.sidebarPillGlassView.frame = targetLocal;
        self.sidebarPillGlassView.alphaValue = 1.0;
    }
}

- (CGFloat)measureRightClusterLeftEdgeForWindowWidth:(CGFloat)winW {
    // Measure actual right-side toolbar cluster width dynamically when laid out in the window
    CGFloat minRightX = winW;
    NSInteger rightItemCount = 0;
    BOOL passedFlex = NO;
    for (NSToolbarItem *ti in self.window.toolbar.visibleItems) {
        if ([ti.itemIdentifier isEqualToString:NSToolbarFlexibleSpaceItemIdentifier]) {
            passedFlex = YES;
            continue;
        }
        if (!passedFlex) continue;
        rightItemCount++;
        NSView *v = ti.view;
        if (v && v.window) {
            NSRect r = [v convertRect:v.bounds toView:nil];
            if (r.origin.x > winW * 0.45 && r.origin.x < minRightX) {
                minRightX = r.origin.x;
            }
        }
    }
    if (minRightX < winW - 40.0) {
        return minRightX - 12.0;
    }
    // Fallback proportional to actual right-side item count before first layout pass
    CGFloat estimatedRightW = MAX(220.0, rightItemCount * 42.0 + 28.0);
    return winW - estimatedRightW;
}

- (void)updateToolbarTabsLayout {
    if (!self.window || !self.leadingSpacerWidthConstraint || !self.tabsWidthConstraint) return;
    CGFloat winW = self.window.contentView.bounds.size.width;
    if (winW < 400.0) return;

    // Determine exact X where the leading spacer starts right after the traffic lights
    CGFloat spacerOriginX = 86.0;
    CGFloat interItemGap = 8.0;
    if (self.leadingSpacerView.window) {
        NSRect spR = [self.leadingSpacerView convertRect:self.leadingSpacerView.bounds toView:nil];
        if (spR.origin.x >= 60.0 && spR.origin.x <= 130.0) {
            spacerOriginX = spR.origin.x;
            if (self.viewTabsControl.window) {
                NSRect tabR = [self.viewTabsControl convertRect:self.viewTabsControl.bounds toView:nil];
                CGFloat measuredGap = tabR.origin.x - NSMaxX(spR);
                if (measuredGap >= 0.0 && measuredGap <= 24.0) {
                    interItemGap = measuredGap;
                }
            }
        }
    }

    // Dynamically reserve clearance for the right-side Liquid Glass action pills
    CGFloat maxRightEdge = [self measureRightClusterLeftEdgeForWindowWidth:winW];

    CGFloat targetLeft = 0.0;
    CGFloat barW = 340.0;

    if (self.sidebarVisible) {
        CGFloat midL = MAX(self.midLeft, self.sidebarWidth + 1.0);
        CGFloat rawMidW = self.midWidth > 120.0 ? self.midWidth : MAX(260.0, maxRightEdge - midL);
        CGFloat midR = MIN(midL + rawMidW, maxRightEdge);
        CGFloat avail = MAX(240.0, midR - midL - 20.0);

        // Lock bar width cleanly to the middle section (equal-width segments prevent badge jitter)
        barW = MIN(avail, MAX(300.0, MIN(avail, 440.0)));
        if (avail < 300.0) barW = avail;

        // Position cleanly inside the middle section — strictly past the sidebar seam
        targetLeft = midL + MAX(10.0, ((midR - midL) - barW) * 0.5);
        if (targetLeft + barW > maxRightEdge) {
            targetLeft = MAX(midL + 10.0, maxRightEdge - barW);
        }
    } else {
        // Full-width views (Essay, Linter, Word): center neatly in the toolbar
        CGFloat avail = MAX(240.0, maxRightEdge - (spacerOriginX + 16.0));
        barW = MIN(avail, 380.0);
        targetLeft = MAX(spacerOriginX + 16.0, (winW - barW) * 0.5);
        if (targetLeft + barW > maxRightEdge) {
            targetLeft = MAX(spacerOriginX + 16.0, maxRightEdge - barW);
        }
    }

    CGFloat spacerW = MAX(0.0, targetLeft - spacerOriginX - interItemGap);

    if (fabs(self.leadingSpacerWidthConstraint.constant - spacerW) > 0.5) {
        self.leadingSpacerWidthConstraint.constant = spacerW;
    }
    if (fabs(self.tabsWidthConstraint.constant - barW) > 0.5) {
        self.tabsWidthConstraint.constant = barW;
    }
}

- (void)windowDidResize:(NSNotification *)notification {
    [self layoutSidebarGlassAnimated:NO];
    [self updateToolbarTabsLayout];
    [self syncTopbarMetricsToWeb];
}

- (void)windowDidEndLiveResize:(NSNotification *)notification {
    [self layoutSidebarGlassAnimated:NO];
    [self updateToolbarTabsLayout];
    [self syncTopbarMetricsToWeb];
}

#pragma mark - Native NSToolbar (macOS 26/27 Liquid Glass Controls)

- (NSArray<NSToolbarItemIdentifier> *)toolbarDefaultItemIdentifiers:(NSToolbar *)toolbar {
    return @[
        kToolbarLeadingSpacerId,
        kToolbarTabsId,
        NSToolbarFlexibleSpaceItemIdentifier,
        kToolbarNewId,
        kToolbarMagicId,
        kToolbarImportPdfId,
        kToolbarPdfsId,
        kToolbarExportId,
        kToolbarInspectorId
    ];
}

- (NSArray<NSToolbarItemIdentifier> *)toolbarAllowedItemIdentifiers:(NSToolbar *)toolbar {
    return [self toolbarDefaultItemIdentifiers:toolbar];
}

- (NSToolbarItem *)toolbar:(NSToolbar *)toolbar
     itemForItemIdentifier:(NSToolbarItemIdentifier)itemIdentifier
 willBeInsertedIntoToolbar:(BOOL)flag {
    if ([itemIdentifier isEqualToString:kToolbarLeadingSpacerId]) {
        NSToolbarItem *item = [[NSToolbarItem alloc] initWithItemIdentifier:itemIdentifier];
        item.bordered = NO;
        NSView *spacer = [[NSView alloc] initWithFrame:NSMakeRect(0, 0, 180, 1)];
        spacer.translatesAutoresizingMaskIntoConstraints = NO;
        self.leadingSpacerWidthConstraint = [spacer.widthAnchor constraintEqualToConstant:180.0];
        self.leadingSpacerWidthConstraint.active = YES;
        [spacer.heightAnchor constraintEqualToConstant:1.0].active = YES;
        self.leadingSpacerView = spacer;
        item.view = spacer;
        return item;
    }

    if ([itemIdentifier isEqualToString:kToolbarTabsId]) {
        NSToolbarItem *item = [[NSToolbarItem alloc] initWithItemIdentifier:itemIdentifier];
        item.label = @"View";
        item.paletteLabel = @"View Switcher";
        NSSegmentedControl *seg = [NSSegmentedControl segmentedControlWithLabels:@[@"Library", @"Essay", @"Linter", @"Word"]
                                                                    trackingMode:NSSegmentSwitchTrackingSelectOne
                                                                          target:self
                                                                          action:@selector(toolbarTabChanged:)];
        seg.segmentStyle = NSSegmentStyleAutomatic;
        seg.segmentDistribution = NSSegmentDistributionFillEqually;
        seg.translatesAutoresizingMaskIntoConstraints = NO;
        seg.selectedSegment = 0;
        self.tabsWidthConstraint = [seg.widthAnchor constraintEqualToConstant:360.0];
        self.tabsWidthConstraint.active = YES;
        self.viewTabsControl = seg;
        item.view = seg;
        return item;
    }

    if ([itemIdentifier isEqualToString:kToolbarNewId]) {
        NSToolbarItem *item = [[NSToolbarItem alloc] initWithItemIdentifier:itemIdentifier];
        item.label = @"New Source";
        item.paletteLabel = @"New Source";
        item.toolTip = @"Create a new AGLC4 source (⌘N)";
        item.image = [NSImage imageWithSystemSymbolName:@"plus" accessibilityDescription:@"New Source"];
        item.bordered = YES;
        LexSetIntegerProp(item, @selector(setStyle:), 1); // NSToolbarItemStyleProminent on macOS 26+
        item.target = self;
        item.action = @selector(toolbarNewSource:);
        self.addSourceItem = item;
        return item;
    }

    if ([itemIdentifier isEqualToString:kToolbarMagicId]) {
        NSToolbarItem *item = [[NSToolbarItem alloc] initWithItemIdentifier:itemIdentifier];
        item.label = @"Magic Wand";
        item.paletteLabel = @"Magic Wand";
        item.toolTip = @"Quick-paste citation, DOI, ISBN, UN symbol or URL (⌘K)";
        item.image = [NSImage imageWithSystemSymbolName:@"wand.and.stars" accessibilityDescription:@"Magic Wand"];
        item.bordered = YES;
        item.target = self;
        item.action = @selector(toolbarToggleMagic:);
        self.magicWandItem = item;
        return item;
    }

    if ([itemIdentifier isEqualToString:kToolbarImportPdfId]) {
        NSToolbarItem *item = [[NSToolbarItem alloc] initWithItemIdentifier:itemIdentifier];
        item.label = @"Import PDF";
        item.paletteLabel = @"Import PDF";
        item.toolTip = @"Import PDF & auto-detect citation (⇧⌘I)";
        item.image = [NSImage imageWithSystemSymbolName:@"doc.badge.plus" accessibilityDescription:@"Import PDF"];
        item.bordered = YES;
        item.target = self;
        item.action = @selector(menuImportPdf:);
        self.importPdfItem = item;
        return item;
    }

    if ([itemIdentifier isEqualToString:kToolbarPdfsId]) {
        NSToolbarItem *item = [[NSToolbarItem alloc] initWithItemIdentifier:itemIdentifier];
        item.label = @"PDF Reader";
        item.paletteLabel = @"PDF Reader";
        item.toolTip = @"Open built-in PDF Reader (⌘5)";
        item.image = [NSImage imageWithSystemSymbolName:@"doc.text" accessibilityDescription:@"PDF Reader"];
        item.bordered = YES;
        item.target = self;
        item.action = @selector(toolbarTogglePdfs:);
        self.pdfsItem = item;
        return item;
    }

    if ([itemIdentifier isEqualToString:kToolbarExportId]) {
        NSMenuToolbarItem *item = [[NSMenuToolbarItem alloc] initWithItemIdentifier:itemIdentifier];
        item.label = @"Export";
        item.paletteLabel = @"Export Library";
        item.toolTip = @"Export library (JSON, BibTeX, RIS, CSL-JSON)";
        item.image = [NSImage imageWithSystemSymbolName:@"square.and.arrow.up" accessibilityDescription:@"Export Library"];
        item.bordered = YES;
        item.showsIndicator = NO;
        item.menu = [self buildExportSubmenu];
        return item;
    }

    if ([itemIdentifier isEqualToString:kToolbarInspectorId]) {
        NSToolbarItem *item = [[NSToolbarItem alloc] initWithItemIdentifier:itemIdentifier];
        item.label = @"Inspector";
        item.paletteLabel = @"Toggle Inspector";
        item.toolTip = @"Show or hide Inspector pane (⌥⌘I)";
        item.image = [NSImage imageWithSystemSymbolName:@"sidebar.trailing" accessibilityDescription:@"Toggle Inspector"];
        item.bordered = YES;
        item.target = self;
        item.action = @selector(toolbarToggleInspector:);
        self.inspectorItem = item;
        return item;
    }

    return nil;
}

- (void)updateNativeToolbarAppearance {
    // Sync segmented tab selection
    if (self.viewTabsControl) {
        NSArray<NSString *> *order = @[@"library", @"essay", @"linter", @"word"];
        NSInteger idx = [order indexOfObject:self.activeView ?: @"library"];
        if (idx != NSNotFound) {
            self.viewTabsControl.selectedSegment = idx;
        } else {
            // PDFs view is active: deselect the 4 main segments cleanly
            self.viewTabsControl.selectedSegment = -1;
        }
        NSString *lintLabel = self.lintCount > 0
            ? [NSString stringWithFormat:@"Linter (%ld)", (long)self.lintCount]
            : @"Linter";
        [self.viewTabsControl setLabel:lintLabel forSegment:2];
    }

    // Native macOS 26 badges & active tinting (resolved at runtime for cross-SDK builds)
    Class badgeCls = NSClassFromString(@"NSItemBadge");
    if (self.pdfsItem) {
        if (badgeCls && [badgeCls respondsToSelector:@selector(badgeWithCount:)]) {
            id badge = self.pdfCount > 0
                ? ((id (*)(Class, SEL, NSInteger))objc_msgSend)(badgeCls, @selector(badgeWithCount:), self.pdfCount)
                : nil;
            LexSetObjectProp(self.pdfsItem, @selector(setBadge:), badge);
        }
        BOOL pdfActive = [self.activeView isEqualToString:@"pdfs"];
        LexSetIntegerProp(self.pdfsItem, @selector(setStyle:), pdfActive ? 1 : 0);
    }
    if (self.magicWandItem) {
        LexSetIntegerProp(self.magicWandItem, @selector(setStyle:), self.magicOpen ? 1 : 0);
    }
}

#pragma mark - Native -> JS Actions

- (void)evalBridge:(NSString *)jsCall {
    if (!self.webView) return;
    NSString *wrapped = [NSString stringWithFormat:@"window.__lexciteNative && window.__lexciteNative.%@;", jsCall];
    [self.webView evaluateJavaScript:wrapped completionHandler:nil];
}

- (void)menuOpenAbout:(id)sender {
    (void)sender;
    [self evalBridge:@"openAbout(false)"];
}

- (void)menuCheckForUpdates:(id)sender {
    (void)sender;
    [self evalBridge:@"openAbout(true)"];
}

- (void)launchMacWordInstaller {
    NSString *scriptPath = [[self resolveAppRoot] stringByAppendingPathComponent:@"scripts/install-word-mac.sh"];
    NSFileManager *fm = [NSFileManager defaultManager];
    if (![fm fileExistsAtPath:scriptPath]) {
        NSAlert *alert = [[NSAlert alloc] init];
        alert.messageText = @"Word Installer Not Found";
        alert.informativeText = @"Could not locate install-word-mac.sh inside LexCite.app.";
        [alert runModal];
        return;
    }
    NSString *escaped = [scriptPath stringByReplacingOccurrencesOfString:@"'" withString:@"'\\''"];
    NSString *launcherContent = [NSString stringWithFormat:
        @"#!/usr/bin/env bash\n"
        @"clear\n"
        @"echo \"==========================================================\"\n"
        @"echo \"   LexCite AGLC4 — Microsoft Word Setup (macOS)\"\n"
        @"echo \"==========================================================\"\n"
        @"echo \"\"\n"
        @"bash '%@'\n"
        @"echo \"\"\n"
        @"echo \"Tip: Close and reopen LexCite once so HTTPS picks up the trusted certificate.\"\n"
        @"read -r -p \"Press Return to close this window...\"\n",
        escaped];
    NSString *launcherPath = [NSTemporaryDirectory() stringByAppendingPathComponent:@"LexCite-Word-Setup.command"];
    [launcherContent writeToFile:launcherPath atomically:YES encoding:NSUTF8StringEncoding error:nil];
    [fm setAttributes:@{ NSFilePosixPermissions: @(0755) } ofItemAtPath:launcherPath error:nil];
    [[NSWorkspace sharedWorkspace] openURL:[NSURL fileURLWithPath:launcherPath]];
}

- (void)menuInstallWord:(id)sender {
    (void)sender;
    [self launchMacWordInstaller];
}

- (void)toolbarTabChanged:(NSSegmentedControl *)sender {
    NSArray<NSString *> *order = @[@"library", @"essay", @"linter", @"word"];
    NSInteger idx = sender.selectedSegment;
    if (idx >= 0 && idx < (NSInteger)order.count) {
        NSString *view = order[idx];
        self.activeView = view;
        [self updateNativeToolbarAppearance];
        [self evalBridge:[NSString stringWithFormat:@"switchView('%@')", view]];
    }
}

- (void)menuSwitchView:(NSMenuItem *)sender {
    NSString *view = [sender.representedObject isKindOfClass:[NSString class]] ? sender.representedObject : @"library";
    self.activeView = view;
    [self updateNativeToolbarAppearance];
    [self evalBridge:[NSString stringWithFormat:@"switchView('%@')", view]];
}

- (void)toolbarNewSource:(id)sender {
    [self evalBridge:@"newSource()"];
}

- (void)toolbarToggleMagic:(id)sender {
    [self evalBridge:@"toggleMagic()"];
}

- (void)toolbarTogglePdfs:(id)sender {
    if ([self.activeView isEqualToString:@"pdfs"]) {
        [self evalBridge:@"switchView('library')"];
    } else {
        [self evalBridge:@"switchView('pdfs')"];
    }
}

- (void)toolbarToggleInspector:(id)sender {
    [self evalBridge:@"toggleInspector()"];
}

- (void)menuImportPdf:(id)sender {
    [self evalBridge:@"importPdf()"];
}

- (void)menuFocusSearch:(id)sender {
    [self evalBridge:@"focusSearch()"];
}

- (void)exportFromMenu:(NSMenuItem *)sender {
    NSString *fmt = [sender.representedObject isKindOfClass:[NSString class]] ? sender.representedObject : @"json";
    [self evalBridge:[NSString stringWithFormat:@"exportFormat('%@')", fmt]];
}

- (void)loadStudioURL {
    NSInteger port = self.activeHttpPort > 0 ? self.activeHttpPort : [self readRuntimeHttpPort];
    if (port <= 0) port = kDefaultHttpPort;
    NSURL *studioURL = [NSURL URLWithString:[NSString stringWithFormat:@"http://127.0.0.1:%ld/", (long)port]];
    NSURLRequest *req = [NSURLRequest requestWithURL:studioURL
                                         cachePolicy:NSURLRequestReloadIgnoringLocalCacheData
                                     timeoutInterval:15.0];
    [self.webView loadRequest:req];
}

- (void)reloadPage:(id)sender {
    NSURL *cur = self.webView.URL;
    if (!cur || !([cur.scheme isEqualToString:@"http"] || [cur.scheme isEqualToString:@"https"])) {
        self.studioLoadRetries = 0;
        [self loadStudioURL];
    } else {
        [self.webView reloadFromOrigin];
    }
}

#pragma mark - JS -> Native Script Message Bridge

- (void)userContentController:(WKUserContentController *)userContentController
      didReceiveScriptMessage:(WKScriptMessage *)message {
    if ([message.name isEqualToString:@"lexciteWindow"]) {
        NSString *action = [message.body isKindOfClass:[NSString class]] ? message.body : nil;
        if ([action isEqualToString:@"drag"]) {
            NSEvent *ev = [NSApp currentEvent];
            if (ev && self.window) [self.window performWindowDragWithEvent:ev];
        } else if ([action isEqualToString:@"zoom"]) {
            if (self.window) [self.window performZoom:nil];
        }
        return;
    }

    if (![message.name isEqualToString:@"lexciteBridge"]) return;
    if (![message.body isKindOfClass:[NSDictionary class]]) return;
    NSDictionary *payload = (NSDictionary *)message.body;
    NSString *type = [payload[@"type"] isKindOfClass:[NSString class]] ? payload[@"type"] : @"";

    if ([type isEqualToString:@"openExternal"]) {
        NSString *urlStr = [payload[@"url"] isKindOfClass:[NSString class]] ? payload[@"url"] : nil;
        NSURL *u = urlStr.length > 0 ? [NSURL URLWithString:urlStr] : nil;
        if (u && ([u.scheme isEqualToString:@"https"] || [u.scheme isEqualToString:@"http"])) {
            [[NSWorkspace sharedWorkspace] openURL:u];
        }
        return;
    }

    if ([type isEqualToString:@"installWord"]) {
        [self launchMacWordInstaller];
        return;
    }

    if ([type isEqualToString:@"sidebar"] || [type isEqualToString:@"layout"]) {
        BOOL vis = [payload[@"visible"] boolValue];
        CGFloat w = [payload[@"width"] doubleValue];
        BOOL visChanged = (vis != self.sidebarVisible);
        self.sidebarVisible = vis;
        if (w >= 150.0 && w <= 500.0) self.sidebarWidth = w;
        if ([payload[@"midLeft"] isKindOfClass:[NSNumber class]]) {
            self.midLeft = [payload[@"midLeft"] doubleValue];
        }
        if ([payload[@"midWidth"] isKindOfClass:[NSNumber class]]) {
            self.midWidth = [payload[@"midWidth"] doubleValue];
        }
        [self layoutSidebarGlassAnimated:visChanged];
        [self updateToolbarTabsLayout];
    } else if ([type isEqualToString:@"sidebarPill"]) {
        BOOL vis = [payload[@"visible"] boolValue];
        BOOL anim = [payload[@"animated"] boolValue];
        if (vis) {
            CGFloat x = [payload[@"x"] doubleValue];
            CGFloat y = [payload[@"y"] doubleValue];
            CGFloat w = [payload[@"w"] doubleValue];
            CGFloat h = [payload[@"h"] doubleValue];
            self.lastPillWebRect = NSMakeRect(x, y, w, h);
            self.hasPillRect = (w > 10.0 && h > 10.0);
        } else {
            self.hasPillRect = NO;
        }
        [self layoutSidebarActivePillAnimated:anim];
    } else if ([type isEqualToString:@"state"]) {
        if ([payload[@"view"] isKindOfClass:[NSString class]]) {
            self.activeView = payload[@"view"];
        }
        if ([payload[@"pdfCount"] isKindOfClass:[NSNumber class]]) {
            self.pdfCount = [payload[@"pdfCount"] integerValue];
        }
        if ([payload[@"lintCount"] isKindOfClass:[NSNumber class]]) {
            self.lintCount = [payload[@"lintCount"] integerValue];
        }
        if ([payload[@"magicOpen"] isKindOfClass:[NSNumber class]]) {
            self.magicOpen = [payload[@"magicOpen"] boolValue];
        }
        if ([payload[@"inspectorOpen"] isKindOfClass:[NSNumber class]]) {
            self.inspectorOpen = [payload[@"inspectorOpen"] boolValue];
        }
        [self updateNativeToolbarAppearance];
    }
}

#pragma mark - Application Launch

- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    [self buildMainMenu];

    NSRect frame = NSMakeRect(0, 0, 1380, 860);
    NSWindowStyleMask style = NSWindowStyleMaskTitled | NSWindowStyleMaskClosable |
                              NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable |
                              NSWindowStyleMaskFullSizeContentView;
    self.window = [[NSWindow alloc] initWithContentRect:frame
                                              styleMask:style
                                                backing:NSBackingStoreBuffered
                                                  defer:NO];
    self.window.delegate = self;
    self.window.title = @"LexCite";
    self.window.titleVisibility = NSWindowTitleHidden;
    self.window.titlebarAppearsTransparent = YES;
    self.window.opaque = NO;
    self.window.backgroundColor = [NSColor clearColor];
    self.window.movableByWindowBackground = NO;
    self.window.minSize = NSMakeSize(920, 600);
    if (@available(macOS 11.0, *)) {
        self.window.toolbarStyle = NSWindowToolbarStyleUnified;
        self.window.titlebarSeparatorStyle = NSTitlebarSeparatorStyleNone;
        NSToolbar *tb = [[NSToolbar alloc] initWithIdentifier:@"LexCiteLiquidGlassToolbar"];
        tb.delegate = self;
        tb.displayMode = NSToolbarDisplayModeIconOnly;
        tb.allowsUserCustomization = NO;
        self.window.toolbar = tb;
    }

    [self applySavedAppearance];
    [self.window center];
    [self.window setFrameAutosaveName:@"LexCiteMainWindow"];
    self.window.releasedWhenClosed = NO;

    // Layer 1: Base macOS behind-window vibrancy canvas
    self.vibrancyView = [[NSVisualEffectView alloc] initWithFrame:self.window.contentView.bounds];
    self.vibrancyView.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    self.vibrancyView.blendingMode = NSVisualEffectBlendingModeBehindWindow;
    self.vibrancyView.material = NSVisualEffectMaterialUnderWindowBackground;
    self.vibrancyView.state = NSVisualEffectStateFollowsWindowActiveState;
    self.window.contentView = self.vibrancyView;

    // Layer 2: Genuine macOS 26/27 Clear Liquid Glass Sidebar Panel (runtime-resolved so it compiles on macOS 14/15/26 SDKs)
    Class glassCls = NSClassFromString(@"NSGlassEffectView");
    if (glassCls) {
        NSView *glass = [[glassCls alloc] initWithFrame:NSMakeRect(8, 8, 212, self.vibrancyView.bounds.size.height - 16)];
        LexSetIntegerProp(glass, @selector(setStyle:), 1); // NSGlassEffectViewStyleClear
        LexSetFloatProp(glass, @selector(setCornerRadius:), 22.0);

        NSView *inner = [[NSView alloc] initWithFrame:glass.bounds];
        inner.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
        if (@available(macOS 14.0, *)) {
            inner.clipsToBounds = YES;
        }

        // Genuine sliding Liquid Glass pill behind the active sidebar item (just like the native top bar!)
        NSView *pill = [[glassCls alloc] initWithFrame:NSMakeRect(6, 0, 196, 32)];
        LexSetIntegerProp(pill, @selector(setStyle:), 0); // NSGlassEffectViewStyleRegular
        LexSetFloatProp(pill, @selector(setCornerRadius:), 16.0);
        pill.hidden = YES;
        pill.alphaValue = 0.0;
        NSView *pillInner = [[NSView alloc] initWithFrame:pill.bounds];
        pillInner.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
        LexSetObjectProp(pill, @selector(setContentView:), pillInner);
        [inner addSubview:pill];
        self.sidebarPillGlassView = pill;

        LexSetObjectProp(glass, @selector(setContentView:), inner);
        self.sidebarGlassView = glass;
    } else {
        NSVisualEffectView *fallback = [[NSVisualEffectView alloc] initWithFrame:NSMakeRect(8, 8, 212, self.vibrancyView.bounds.size.height - 16)];
        fallback.blendingMode = NSVisualEffectBlendingModeBehindWindow;
        fallback.material = NSVisualEffectMaterialSidebar;
        fallback.state = NSVisualEffectStateFollowsWindowActiveState;
        fallback.wantsLayer = YES;
        fallback.layer.cornerRadius = 22.0;
        fallback.layer.masksToBounds = YES;
        self.sidebarGlassView = fallback;
    }
    [self.vibrancyView addSubview:self.sidebarGlassView];

    // Layer 3: Transparent WKWebView hosting the studio UI
    WKWebViewConfiguration *cfg = [[WKWebViewConfiguration alloc] init];
    cfg.preferences.elementFullscreenEnabled = YES;
    [cfg.preferences setValue:@YES forKey:@"developerExtrasEnabled"];

    WKUserContentController *ucc = [[WKUserContentController alloc] init];
    [ucc addScriptMessageHandler:self name:@"lexciteWindow"];
    [ucc addScriptMessageHandler:self name:@"lexciteBridge"];

    CGFloat initialTopH = [self currentTopbarHeight];
    NSString *bootstrapJs = [NSString stringWithFormat:
        @"document.documentElement.classList.add('macos-native','macos-native-toolbar');"
        @"document.documentElement.style.setProperty('--native-topbar-h','%.1fpx');",
        initialTopH];
    WKUserScript *nativeFlag = [[WKUserScript alloc] initWithSource:bootstrapJs
                                                      injectionTime:WKUserScriptInjectionTimeAtDocumentStart
                                                   forMainFrameOnly:YES];
    [ucc addUserScript:nativeFlag];
    cfg.userContentController = ucc;

    self.webView = [[WKWebView alloc] initWithFrame:self.vibrancyView.bounds configuration:cfg];
    self.webView.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    [self.webView setValue:@NO forKey:@"drawsBackground"];
    self.webView.UIDelegate = self;
    self.webView.navigationDelegate = self;
    [self.vibrancyView addSubview:self.webView];

    [self layoutSidebarGlassAnimated:NO];
    dispatch_async(dispatch_get_main_queue(), ^{
        [self updateToolbarTabsLayout];
    });

    NSString *splash = @"<html><head><style>"
        @":root{color-scheme:light dark;}"
        @"body{font-family:-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:transparent;color:#1d1d1f;}"
        @"@media(prefers-color-scheme:dark){body{color:#f5f5f7;}}"
        @"</style></head><body><div style='text-align:center'>"
        @"<div style='width:46px;height:46px;margin:0 auto 12px;border-radius:12px;background:linear-gradient(180deg,#2e85ff,#0066e6);color:#fff;display:grid;place-items:center;font-family:Georgia,serif;font-size:28px;font-weight:700;box-shadow:0 6px 18px rgba(0,122,255,0.32)'>§</div>"
        @"<div style='font-size:14px;font-weight:600;opacity:0.88'>Starting LexCite…</div>"
        @"</div></body></html>";
    [self.webView loadHTMLString:splash baseURL:nil];

    [self.window makeKeyAndOrderFront:nil];
    [NSApp activateIgnoringOtherApps:YES];

    [self ensureServerRunning:^{
        self.studioLoadRetries = 0;
        [self loadStudioURL];
    }];
}

- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation {
    if ([webView.URL.scheme isEqualToString:@"http"] || [webView.URL.scheme isEqualToString:@"https"]) {
        self.studioLoadRetries = 0;
    }
    [self syncTopbarMetricsToWeb];
    [self layoutSidebarGlassAnimated:NO];
    [self updateToolbarTabsLayout];
}

- (void)webView:(WKWebView *)webView didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    if (error.code == NSURLErrorCancelled) return;
    if (self.studioLoadRetries < 60) {
        self.studioLoadRetries++;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.6 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
            NSInteger p = [self readRuntimeHttpPort];
            if (p > 0) self.activeHttpPort = p;
            [self loadStudioURL];
        });
    }
}

- (BOOL)applicationShouldHandleReopen:(NSApplication *)sender hasVisibleWindows:(BOOL)flag {
    if (!flag && self.window) {
        [self.window makeKeyAndOrderFront:nil];
    }
    return YES;
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender {
    return NO;
}

- (void)applicationWillTerminate:(NSNotification *)notification {
    if (self.ownsServer && self.serverTask && self.serverTask.isRunning) {
        [self.serverTask terminate];
    }
}

#pragma mark - WKUIDelegate & Navigation / Downloads

- (void)webView:(WKWebView *)webView runJavaScriptAlertPanelWithMessage:(NSString *)message
initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(void))completionHandler {
    NSAlert *alert = [[NSAlert alloc] init];
    alert.messageText = @"LexCite";
    alert.informativeText = message ?: @"";
    [alert addButtonWithTitle:@"OK"];
    [alert beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse r) {
        completionHandler();
    }];
}

- (void)webView:(WKWebView *)webView runJavaScriptConfirmPanelWithMessage:(NSString *)message
initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(BOOL))completionHandler {
    NSAlert *alert = [[NSAlert alloc] init];
    alert.messageText = @"LexCite";
    alert.informativeText = message ?: @"";
    [alert addButtonWithTitle:@"OK"];
    [alert addButtonWithTitle:@"Cancel"];
    [alert beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse r) {
        completionHandler(r == NSAlertFirstButtonReturn);
    }];
}

- (void)webView:(WKWebView *)webView runJavaScriptTextInputPanelWithPrompt:(NSString *)prompt
    defaultText:(NSString *)defaultText initiatedByFrame:(WKFrameInfo *)frame
completionHandler:(void (^)(NSString *))completionHandler {
    NSAlert *alert = [[NSAlert alloc] init];
    alert.messageText = prompt ?: @"LexCite";
    [alert addButtonWithTitle:@"OK"];
    [alert addButtonWithTitle:@"Cancel"];
    NSTextField *input = [[NSTextField alloc] initWithFrame:NSMakeRect(0, 0, 320, 24)];
    input.stringValue = defaultText ?: @"";
    alert.accessoryView = input;
    [alert.window setInitialFirstResponder:input];
    [alert beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse r) {
        completionHandler(r == NSAlertFirstButtonReturn ? input.stringValue : nil);
    }];
}

- (void)webView:(WKWebView *)webView runOpenPanelWithParameters:(WKOpenPanelParameters *)parameters
initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(NSArray<NSURL *> *))completionHandler {
    NSOpenPanel *panel = [NSOpenPanel openPanel];
    panel.canChooseFiles = YES;
    panel.canChooseDirectories = NO;
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection;
    [panel beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse r) {
        completionHandler(r == NSModalResponseOK ? panel.URLs : nil);
    }];
}

- (WKWebView *)webView:(WKWebView *)webView createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration
   forNavigationAction:(WKNavigationAction *)navigationAction windowFeatures:(WKWindowFeatures *)windowFeatures {
    if (navigationAction.request.URL) {
        [[NSWorkspace sharedWorkspace] openURL:navigationAction.request.URL];
    }
    return nil;
}

- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)navigationAction
decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler {
    NSURL *url = navigationAction.request.URL;
    if (navigationAction.shouldPerformDownload) {
        decisionHandler(WKNavigationActionPolicyDownload);
        return;
    }
    if (url && ([url.scheme isEqualToString:@"http"] || [url.scheme isEqualToString:@"https"])) {
        BOOL isLocal = [url.host isEqualToString:@"localhost"] || [url.host isEqualToString:@"127.0.0.1"];
        if (!isLocal && navigationAction.navigationType == WKNavigationTypeLinkActivated) {
            [[NSWorkspace sharedWorkspace] openURL:url];
            decisionHandler(WKNavigationActionPolicyCancel);
            return;
        }
    }
    decisionHandler(WKNavigationActionPolicyAllow);
}

- (void)webView:(WKWebView *)webView navigationAction:(WKNavigationAction *)navigationAction
didBecomeDownload:(WKDownload *)download {
    download.delegate = self;
}

- (void)download:(WKDownload *)download decideDestinationUsingResponse:(NSURLResponse *)response
suggestedFilename:(NSString *)suggestedFilename completionHandler:(void (^)(NSURL *))completionHandler {
    NSSavePanel *panel = [NSSavePanel savePanel];
    panel.nameFieldStringValue = suggestedFilename ?: @"lexcite-backup.json";
    [panel beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse r) {
        completionHandler(r == NSModalResponseOK ? panel.URL : nil);
    }];
}

@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        NSApplication *app = [NSApplication sharedApplication];
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        LexCiteAppDelegate *delegate = [[LexCiteAppDelegate alloc] init];
        app.delegate = delegate;
        [app run];
    }
    return 0;
}
