function getCSS() {
  return `
#${PANEL_ID}{--ms-accent:var(--SmartThemeFavColor,#c9957a);--ms-accent-rgb:201,149,122;--ms-danger:#a93226;--ms-danger-rgb:169,50,38;--ms-success:#3a8a3a;}
#${PANEL_ID}{position:fixed;z-index:9998;background-color:var(--SmartThemeBlurTintColor,#1a1a2e);border:1px solid var(--SmartThemeBorderColor,#333);border-radius:10px;box-shadow:0 4px 24px rgba(0,0,0,0.45);display:none;flex-direction:column;color:var(--SmartThemeBodyColor,#ccc);font-family:inherit;font-size:14px;overflow:hidden;width:500px;max-width:92vw;max-height:var(--ms-overlay-panel-max-height,82vh);min-width:320px;left:50%;top:60px;transform:translateX(-50%);}
/* 输入的宽度是画到屏幕上的像素；先抵消字号 zoom，再让宽度随窗口收窄。 */
#${PANEL_ID}.ms-ui-custom-width:not(.ms-panel-fullscreen,.ms-focus-mode,.ms-bd-editor-mode,.ms-modal-expand-mode,.ms-fs-editor-mode){box-sizing:border-box;min-width:0;width:calc(var(--ms-ui-panel-width) / var(--ms-ui-zoom))!important;max-width:calc(96vw / var(--ms-ui-zoom))!important;}
#${PANEL_ID}.ms-visible{display:flex;}
#${PANEL_ID}.ms-collapsed .ms-body,#${PANEL_ID}.ms-collapsed .ms-toolbar,#${PANEL_ID}.ms-collapsed .ms-footer,#${PANEL_ID}.ms-collapsed .ms-filter-panel,#${PANEL_ID}.ms-collapsed .ms-title-note-panel{display:none!important;}
#${PANEL_ID}.ms-collapsed .ms-header{border-bottom:none;padding:1px 10px;min-height:18px;}
#${PANEL_ID}.ms-collapsed .ms-hbtn{width:18px;height:18px;font-size:10px;}
#${PANEL_ID}.ms-collapsed .ms-title-wrap{flex:1;}
.ms-header{display:flex;align-items:center;min-height:28px;padding:3px 10px;cursor:move;user-select:none;border-bottom:none;gap:6px;flex-shrink:0;touch-action:none;flex-wrap:wrap;}
.ms-window-actions{display:flex;align-items:center;gap:6px;flex-shrink:0;}
.ms-header .ms-drag-handle{color:var(--SmartThemeBodyColor,#888);font-size:12px;opacity:0.4;flex-shrink:0;}
.ms-title-wrap{flex:1;min-width:0;display:flex;align-items:center;gap:4px;}
.ms-header .ms-title{font-weight:600;font-size:14px;min-width:0;max-width:60%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto;}
.ms-header .ms-count{font-size:11px;color:var(--SmartThemeQuoteColor,#888);flex-shrink:0;}
.ms-location-link{cursor:pointer;}
.ms-location-link:hover{text-decoration:underline;text-underline-offset:2px;}
.ms-location-link:focus-visible{outline:2px solid var(--ms-accent);outline-offset:-1px;}
.ms-preview-title-link{display:block;max-width:100%;padding:0;border:0;border-radius:3px;background:none;color:inherit;font:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-decoration:underline;text-underline-offset:2px;}
.ms-title-info{display:none;width:22px;height:22px;border:none;background:transparent;color:var(--SmartThemeQuoteColor,#777);cursor:pointer;border-radius:6px;padding:0;align-items:center;justify-content:center;font-size:12px;flex-shrink:0;transition:background 0.15s,color 0.15s;}
.ms-title-info:hover,.ms-title-info.open{background:rgba(var(--ms-accent-rgb),0.12);color:var(--ms-accent);}
.ms-title-note-inline{display:none;min-width:0;max-width:45%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px;line-height:1;color:var(--SmartThemeQuoteColor,#999);opacity:0.92;}
.ms-title-note-inline.open{display:inline-block;}
.ms-title-note-panel{display:none;flex:0 0 100%;box-sizing:border-box;margin:-2px 0 0 20px;padding:0 0 3px 0;background:transparent;max-height:min(30vh,220px);overflow-y:auto;cursor:auto;}
.ms-title-note-panel.open{display:block;}
.ms-title-note-panel::-webkit-scrollbar{width:4px;}
.ms-title-note-panel::-webkit-scrollbar-thumb{background:var(--SmartThemeBorderColor,#444);border-radius:4px;}
.ms-title-note-panel .ms-preview-content{padding:0;font-size:12px;line-height:1.65;color:var(--SmartThemeQuoteColor,#999);}
.ms-title-note-panel .ms-preview-content>*{margin-top:0!important;margin-bottom:0!important;}
.ms-hbtn{width:26px;height:26px;border:none;background:transparent;color:var(--SmartThemeBodyColor,#aaa);cursor:pointer;display:flex;align-items:center;justify-content:center;border-radius:6px;font-size:13px;flex-shrink:0;padding:0;transition:background 0.15s;}
.ms-hbtn:hover{background:rgba(255,255,255,0.08);}
.ms-toolbar{display:flex;align-items:center;gap:6px;padding:8px 12px;border-bottom:none;flex-shrink:0;flex-wrap:wrap;}
.ms-search{appearance:none!important;-webkit-appearance:none!important;flex:1;min-width:100px;padding:6px 10px;background-color:var(--ms-themed-input-bg,var(--SmartThemeBlurTintColor,#222))!important;background-image:none!important;border:var(--ms-themed-input-border,1px solid var(--SmartThemeBorderColor,#444))!important;border-radius:var(--ms-themed-input-radius,8px)!important;box-shadow:var(--ms-themed-input-shadow,none)!important;color:var(--ms-themed-input-color,var(--SmartThemeBodyColor,#ccc))!important;font-size:13px;font-family:inherit;outline:none;}
.ms-search:focus{border-color:var(--SmartThemeQuoteColor,#666);}
.ms-toolbar-actions{display:flex;gap:4px;margin-left:auto;flex-shrink:0;}
.ms-tbtn{padding:5px 10px;border:1px solid var(--SmartThemeBorderColor,#444);background:transparent;color:var(--SmartThemeBodyColor,#aaa);border-radius:8px;cursor:pointer;font-size:12px;font-family:inherit;white-space:nowrap;transition:background 0.15s,color 0.15s;box-sizing:border-box;}
.ms-tbtn:hover{background:rgba(255,255,255,0.06);}
.ms-tbtn.danger{color:var(--ms-danger);border-color:rgba(var(--ms-danger-rgb),0.3);}
.ms-tbtn.danger:hover{background:rgba(var(--ms-danger-rgb),0.08);border-color:var(--ms-danger);}
.ms-tbtn.active{background:rgba(var(--ms-accent-rgb),0.15);color:var(--ms-accent);border-color:var(--ms-accent);}
.ms-body{flex:1;overflow-y:auto;overflow-x:hidden;padding:4px 0;min-height:80px;}
.ms-subgroup-parent{display:inline-flex;align-items:center;gap:6px;margin:0;padding:2px 0;border:0;border-radius:3px;background:none;color:inherit;font:inherit;cursor:pointer;}
.ms-subgroup-parent>span{text-decoration:underline;text-underline-offset:2px;}
.ms-subgroup-parent:hover{background:rgba(255,255,255,0.08);}
.ms-subgroup-parent:focus-visible{outline:2px solid var(--ms-accent);outline-offset:2px;}
.ms-body::-webkit-scrollbar{width:5px;}
.ms-body::-webkit-scrollbar-thumb{background:var(--SmartThemeBorderColor,#444);border-radius:4px;}
#${PANEL_ID} textarea::-webkit-scrollbar,#${PANEL_ID} #ms-edit-preview-pane::-webkit-scrollbar{width:5px;}
#${PANEL_ID} textarea::-webkit-scrollbar-thumb,#${PANEL_ID} #ms-edit-preview-pane::-webkit-scrollbar-thumb{background:var(--SmartThemeBorderColor,#444);border-radius:4px;}
#${PANEL_ID} .ms-footer{padding:5px 10px;border-top:1px solid var(--SmartThemeBorderColor,#333);font-size:11px;color:var(--SmartThemeQuoteColor,#666);flex-shrink:0;display:flex;flex-direction:row!important;align-items:center;justify-content:space-between;gap:6px;min-height:28px;flex-wrap:nowrap!important;overflow:hidden;}
#${PANEL_ID}:not(.ms-collapsed) .ms-footer[style*="block"]{display:flex!important;}
.ms-footer>span:first-child{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex-shrink:1;}
#${PANEL_ID} .ms-footer-btns{display:flex;gap:6px;flex-shrink:0;flex-wrap:nowrap!important;white-space:nowrap;justify-content:flex-end;}
.ms-footer-btns a{color:var(--SmartThemeQuoteColor,#777);cursor:pointer;font-size:11px;text-decoration:none;transition:color 0.15s;white-space:nowrap;}
.ms-footer-btns a:hover{color:var(--SmartThemeBodyColor,#ccc);}
.ms-batch-bar{display:flex;gap:4px;width:100%;align-items:center;flex-wrap:nowrap;}
.ms-batch-bar .ms-batch-count{font-size:12px;color:var(--SmartThemeBodyColor,#ccc);white-space:nowrap;margin-right:auto;}
.ms-batch-btn{padding:4px 7px;border:1px solid var(--SmartThemeBorderColor,#444);background:transparent;color:var(--SmartThemeBodyColor,#aaa);border-radius:6px;cursor:pointer;font-size:11px;font-family:inherit;transition:background 0.15s;white-space:nowrap;display:inline-flex;align-items:center;gap:3px;}
.ms-batch-btn:hover{background:rgba(255,255,255,0.06);}
.ms-batch-btn.danger{color:var(--ms-danger);border-color:var(--ms-danger);}
.ms-batch-btn.danger:hover{background:rgba(var(--ms-danger-rgb),0.12);}
.ms-nav-item{display:flex;align-items:center;padding:10px 14px;cursor:pointer;gap:10px;transition:background 0.12s;border-bottom:1px solid rgba(255,255,255,0.03);}
.ms-swipe-wrap{position:relative;overflow:hidden;}
.ms-swipe-row{display:flex;transition:transform 0.25s cubic-bezier(0.25,0.8,0.25,1);will-change:transform;touch-action:pan-y;}
.ms-swipe-wrap.ms-swiping .ms-swipe-row{transition:none;}
.ms-swipe-content{flex:0 0 100%;width:100%;box-sizing:border-box;}
.ms-swipe-del{flex:0 0 80px;width:80px;border:none;background:var(--ms-danger);color:#fff;font-size:12px;font-family:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer;-webkit-tap-highlight-color:transparent;}
.ms-swipe-del i{font-size:15px;}
.ms-swipe-del:active{filter:brightness(0.88);}
.ms-nav-item:hover{background:rgba(255,255,255,0.04);}
.ms-nav-icon{width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:13px;flex-shrink:0;contain:layout style paint;}
.ms-nav-icon img{content-visibility:auto;}
.ms-nav-info{flex:1;min-width:0;}
.ms-nav-title{font-size:13px;font-weight:500;color:var(--SmartThemeBodyColor,#ddd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-nav-note{font-size:10px;color:var(--SmartThemeQuoteColor,#555);margin-top:2px;font-style:italic;line-height:1.35;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:break-word;word-break:break-word;}
.ms-nav-cnt{font-size:11px;color:var(--SmartThemeQuoteColor,#777);flex-shrink:0;margin-left:auto;padding-left:8px;}
.ms-nav-chevron{color:var(--SmartThemeQuoteColor,#555);font-size:11px;flex-shrink:0;}
.ms-nav-sel-badge{font-size:9px;color:var(--ms-accent);flex-shrink:0;margin-left:4px;}
.ms-card{display:flex;flex-wrap:wrap;align-items:center;padding:8px 14px;gap:6px;transition:background 0.12s;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.03);position:relative;}
.ms-card:hover{background:rgba(255,255,255,0.04);}
:is(.ms-reorder-item,.ms-card,.ms-sg-entry,.ms-series-header).ms-just-viewed{animation:ms-flash-highlight 1.5s ease-out;}
.ms-card.ms-stage-injecting{box-shadow:inset 3px 0 0 0 var(--ms-accent);background:rgba(var(--ms-accent-rgb),0.06);}
.ms-nav-item.ms-stage-injecting{box-shadow:inset 3px 0 0 0 var(--ms-accent);background:rgba(var(--ms-accent-rgb),0.06);}
.ms-series-group.ms-stage-injecting>.ms-series-header{box-shadow:inset 3px 0 0 0 var(--ms-accent);background:rgba(var(--ms-accent-rgb),0.06);}
@keyframes ms-flash-highlight{0%{background:rgba(var(--ms-accent-rgb),0.18);}100%{background:transparent;}}
.ms-card.selected{background:rgba(var(--ms-accent-rgb),0.1);}
.ms-card-check{width:18px;height:18px;border:2px solid var(--SmartThemeBorderColor,#555);border-radius:4px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:10px;color:transparent;transition:all 0.15s;}
#${PANEL_ID} .ms-card-check>i,#${PANEL_ID} .ms-gitem-check>i,#${PANEL_ID} .ms-series-check>i{color:inherit!important;font-size:10px!important;}
#${PANEL_ID} .ms-nav-icon>i,#${PANEL_ID} .ms-sg-entry-icon>i,#${PANEL_ID} .ms-adv-entry-icon>i,#${PANEL_ID} .ms-modal-icon>i,#${PANEL_ID} .ms-modal-list-icon>i,
#${PANEL_ID} .ms-set-ico>i,#${PANEL_ID} .ms-lost-icon>i{color:inherit!important;font-size:inherit!important;}
.ms-card.selected .ms-card-check{background:var(--ms-accent);border-color:var(--ms-accent);color:#fff;}
.ms-card-star{flex-shrink:0;width:20px;text-align:center;cursor:pointer;}
.ms-card-star .fa-star{font-size:12px;color:var(--SmartThemeBorderColor,#3a3a3a);opacity:0.25;transition:all 0.15s;}
.ms-card-star.active .fa-star{color:var(--ms-accent);opacity:1;}
.ms-card-star:hover .fa-star{opacity:0.6;}
.ms-card-pin{flex-shrink:0;width:16px;text-align:center;font-size:10px;color:var(--ms-accent);opacity:0.7;}
.ms-card-info{flex:1;min-width:0;}
.ms-card-locations{display:flex;flex-wrap:wrap;align-items:center;gap:2px 7px;font-size:10px;line-height:1.3;}
.ms-card-location{display:inline-flex;align-items:center;gap:3px;min-width:0;max-width:100%;margin:0;padding:0;border:0;border-radius:2px;background:none;color:var(--SmartThemeQuoteColor,#999);font:inherit;}
.ms-card-location>i{flex:none;font-size:9px;}
.ms-card-location-label{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}
.ms-card-title{font-size:13px;font-weight:500;color:var(--SmartThemeBodyColor,#ddd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-card-meta{font-size:10px;color:var(--SmartThemeQuoteColor,#666);margin-top:2px;display:flex;gap:4px;align-items:center;flex-wrap:wrap;}
.ms-card-preview{font-size:11px;color:var(--SmartThemeQuoteColor,#777);overflow:hidden;text-overflow:ellipsis;margin-top:2px;white-space:nowrap;}
.ms-card-preview.ms-has-search{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}
.ms-card-quick{display:flex;gap:2px;flex-shrink:0;}
.ms-card-qbtn{width:24px;height:24px;border:none;background:transparent;color:var(--SmartThemeQuoteColor,#666);cursor:pointer;display:flex;align-items:center;justify-content:center;border-radius:6px;font-size:10px;transition:background 0.12s,color 0.12s;padding:0;}
.ms-card-qbtn:hover{background:rgba(255,255,255,0.08);color:var(--SmartThemeBodyColor,#ccc);}
/* Match the input icon's FA theme rules, then let the inline plane inherit its size and color. */
#${PANEL_ID} .ms-card-qbtn>.ms-card-send-icon{display:inline-flex;align-items:center;justify-content:center;}
#${PANEL_ID} .ms-card-send-icon::before{display:none!important;}
#${PANEL_ID} .ms-card-send-icon>.ms-send-icon{width:1em!important;height:1em!important;flex:none;font-size:inherit!important;color:inherit!important;fill:currentColor!important;}
.ms-card-tags-row{width:100%;display:flex;justify-content:flex-end;align-items:center;gap:4px;flex-wrap:wrap;padding-left:38px;margin-top:-2px;}
.ms-card-ts{font-size:9px;color:var(--SmartThemeQuoteColor,#666);opacity:0.7;display:inline-flex;align-items:center;gap:2px;margin-left:auto;white-space:nowrap;}
.ms-card-ts i{font-size:8px;}
.ms-tag-chip{display:inline-block;padding:1px 6px;border-radius:3px;font-size:9px;line-height:1.4;color:#fff;white-space:nowrap;}
.ms-tag-chip-sm{font-size:8px;padding:0 4px;}
.ms-empty{text-align:center;padding:40px 20px;color:var(--SmartThemeQuoteColor,#555);font-size:13px;}
.ms-empty i{font-size:32px;opacity:0.25;display:block;margin-bottom:12px;}
.ms-cg-avatar{box-shadow:0 1px 3px rgba(0,0,0,0.2);}
.ms-cg-avatar img{display:block;}
#ms-birthday-banner button.ms-tbtn{background:rgba(255,255,255,0.04);}
#ms-birthday-banner button.ms-tbtn:hover{background:rgba(var(--ms-accent-rgb),0.15);}
@keyframes ms-bd-slidein{0%{transform:translateY(-100%) scale(0.95);opacity:0;}50%{transform:translateY(6px) scale(1.02);opacity:1;}75%{transform:translateY(-3px) scale(1);}100%{transform:translateY(0) scale(1);opacity:1;}}
@keyframes ms-bd-cake-dance{0%,100%{transform:rotate(0deg) scale(1);}20%{transform:rotate(-15deg) scale(1.1);}40%{transform:rotate(0deg) scale(1);}60%{transform:rotate(15deg) scale(1.1);}80%{transform:rotate(0deg) scale(1);}}
@keyframes ms-bd-avatar-pulse{0%,100%{box-shadow:0 0 0 0 rgba(232,136,170,0.6),0 0 12px rgba(232,136,170,0.3);}50%{box-shadow:0 0 0 6px rgba(232,136,170,0),0 0 20px rgba(232,136,170,0.5);}}
@keyframes ms-bd-confetti-fall{0%{transform:translateY(-30px) translateX(0) rotate(0deg) scale(0.8);opacity:0;}8%{opacity:1;transform:translateY(0) translateX(calc(var(--swayX,0px) * 0.2)) rotate(40deg) scale(1);}25%{transform:translateY(50px) translateX(calc(var(--swayX,0px) * 0.5)) rotate(180deg) scale(1);}50%{transform:translateY(110px) translateX(var(--swayX,0px)) rotate(360deg) scale(1);}75%{transform:translateY(170px) translateX(calc(var(--swayX,0px) * 0.5)) rotate(540deg) scale(0.95);}92%{opacity:1;}100%{transform:translateY(220px) translateX(0) rotate(720deg) scale(0.7);opacity:0;}}
@keyframes ms-bd-bg-flow{0%,100%{background-position:0% 50%;}50%{background-position:100% 50%;}}
@keyframes ms-bd-text-shimmer{0%{background-position:0% 50%;}100%{background-position:200% 50%;}}
.ms-bd-banner{position:relative;padding:12px 14px;background:linear-gradient(135deg,rgba(232,136,170,0.18),rgba(var(--ms-accent-rgb),0.12),rgba(255,200,150,0.15),rgba(232,136,170,0.18));background-size:300% 300%;border-bottom:1px solid rgba(232,136,170,0.35);display:flex;align-items:center;gap:10px;font-size:12px;animation:ms-bd-slidein 0.8s cubic-bezier(0.34,1.56,0.64,1),ms-bd-bg-flow 6s ease-in-out infinite;z-index:2;}
.ms-bd-confetti{position:absolute;left:0;right:0;top:0;height:1px;pointer-events:none;overflow:visible;z-index:0;}
.ms-bd-confetti-piece{position:absolute;top:0;animation:ms-bd-confetti-fall 3.5s ease-in-out infinite;pointer-events:none;filter:drop-shadow(0 0 3px currentColor);will-change:transform,opacity;}
.ms-bd-avatars{display:flex;align-items:center;flex-shrink:0;position:relative;z-index:1;}
.ms-bd-avatar-wrap{width:32px;height:32px;border-radius:50%;overflow:hidden;border:2px solid #e88aaa;background:rgba(232,136,170,0.15);margin-left:-8px;position:relative;animation:ms-bd-avatar-pulse 1.8s ease-in-out infinite;}
.ms-bd-avatar-wrap:first-child{margin-left:0;}
.ms-bd-avatar-wrap img{width:100%;height:100%;object-fit:cover;display:block;}
.ms-bd-avatar-fallback{display:flex;align-items:center;justify-content:center;color:#e88aaa;font-size:14px;}
.ms-bd-avatar-more{width:28px;height:28px;border-radius:50%;background:rgba(232,136,170,0.25);color:#e88aaa;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:600;margin-left:-6px;border:2px solid rgba(232,136,170,0.4);position:relative;z-index:0;flex-shrink:0;}
.ms-bd-cake{color:#e88aaa;font-size:18px;flex-shrink:0;display:inline-block;animation:ms-bd-cake-dance 1.6s ease-in-out infinite;transform-origin:bottom center;position:relative;z-index:1;}
.ms-bd-text{flex:1;position:relative;z-index:1;line-height:1.5;min-width:0;}
.ms-bd-text strong{background:linear-gradient(90deg,#e88aaa,var(--ms-accent),#ffb088,#e88aaa);background-size:200% auto;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;font-weight:700;animation:ms-bd-text-shimmer 3s linear infinite;}
.ms-section-label{padding:14px 14px 6px 0;font-size:13px;font-weight:600;color:var(--SmartThemeBodyColor,#ddd);letter-spacing:0.02em;text-transform:none;display:flex;align-items:center;gap:8px;}
.ms-section-label::before{content:"";display:inline-block;width:3px;height:14px;background:var(--ms-accent);border-radius:2px;flex-shrink:0;}
.ms-divider{height:1px;background:var(--SmartThemeBorderColor,#333);margin:6px 14px;}
.ms-hl{background:rgba(var(--ms-accent-rgb),0.3);color:inherit;padding:0 1px;border-radius:2px;}
.ms-preview-content{padding:14px;line-height:1.7;font-size:13px;color:var(--SmartThemeBodyColor,#ccc);overflow-wrap:break-word;word-break:break-word;}
.ms-preview-content>:first-child{margin-top:0!important;}
.ms-preview-content h1{font-size:1.5em;font-weight:700;margin:0.7em 0 0.3em;color:var(--SmartThemeBodyColor,#eee);line-height:1.3;}
.ms-preview-content h2{font-size:1.35em;font-weight:700;margin:0.6em 0 0.25em;color:var(--SmartThemeBodyColor,#eee);line-height:1.3;}
.ms-preview-content h3{font-size:1.2em;font-weight:600;margin:0.5em 0 0.2em;color:var(--SmartThemeBodyColor,#eee);line-height:1.3;}
.ms-preview-content h4{font-size:1.08em;font-weight:600;margin:0.4em 0 0.15em;color:var(--SmartThemeBodyColor,#ddd);line-height:1.3;}
.ms-preview-content h5{font-size:0.95em;font-weight:600;margin:0.3em 0 0.1em;color:var(--SmartThemeBodyColor,#ddd);line-height:1.3;}
.ms-preview-content h6{font-size:0.85em;font-weight:600;margin:0.25em 0 0.1em;color:var(--SmartThemeQuoteColor,#bbb);line-height:1.3;}
.ms-preview-content strong{color:var(--SmartThemeEmColor,var(--ms-accent));font-weight:700;}
.ms-preview-content em{color:var(--SmartThemeEmColor,var(--ms-accent));font-style:italic;}
.ms-preview-content u{text-decoration-color:var(--SmartThemeUnderlineColor,var(--ms-accent));}
.ms-preview-content del{opacity:0.5;}
.ms-preview-content .ms-quote-text{color:var(--SmartThemeQuoteColor,#999);}
.ms-md-link{color:var(--ms-accent);text-decoration:underline;text-decoration-style:dotted;text-underline-offset:2px;cursor:pointer;}
.ms-md-link:hover{opacity:0.8;}
.ms-md-img{max-width:100%;border-radius:6px;margin:4px 0;display:block;}
.ms-md-hr{border:none;border-top:1px solid var(--SmartThemeBorderColor,#444);margin:10px 0;}
.ms-md-table{width:100%;border-collapse:collapse;margin:6px 0;font-size:12px;}
.ms-md-table th,.ms-md-table td{border:1px solid var(--SmartThemeBorderColor,#444);padding:6px 10px;text-align:left;}
.ms-md-table th{background:rgba(255,255,255,0.04);font-weight:600;color:var(--SmartThemeBodyColor,#ddd);}
.ms-md-table td{color:var(--SmartThemeBodyColor,#ccc);}
.ms-task{list-style:none;margin-left:0!important;display:flex;align-items:flex-start;gap:6px;padding:2px 0;}
.ms-task input[type="checkbox"]{margin-top:3px;flex-shrink:0;cursor:pointer;}
.ms-task-done{opacity:0.55;}
.ms-task-done>span,.ms-task-done>strong,.ms-task-done>em{text-decoration:line-through;}
.ms-preview-content blockquote{border-left:3px solid var(--SmartThemeQuoteColor,var(--ms-accent));background:var(--SmartThemeBlurTintColor,rgba(var(--ms-accent-rgb),0.05));padding:5px 10px;margin:0.3em 0;color:var(--SmartThemeQuoteColor,#999);font-style:italic;border-radius:0 4px 4px 0;}
.ms-preview-content li{margin-left:18px;margin-bottom:0;padding:0;line-height:1.6;}
.ms-changelog li{text-align:left;}
.ms-changelog li+strong{display:block;margin-top:12px;}
.ms-preview-content code.ms-ic{background:var(--SmartThemeBlurTintColor,rgba(128,128,128,0.2));color:var(--SmartThemeEmColor,var(--ms-accent));border:1px solid var(--SmartThemeBorderColor,rgba(128,128,128,0.3));padding:1px 5px;border-radius:3px;font-size:12px;word-break:break-all;}
.ms-preview-content pre.ms-codeblock{background:var(--SmartThemeBlurTintColor,rgba(0,0,0,0.3));border:1px solid var(--SmartThemeBorderColor,#444);box-shadow:inset 0 0 10px var(--SmartThemeShadowColor,transparent);border-radius:6px;padding:10px 12px;margin:6px 0;overflow-x:auto;font-size:12px;line-height:1.5;}
.ms-preview-content pre.ms-codeblock code{color:var(--SmartThemeBodyColor,#ccc);font-family:Consolas,"Courier New",monospace;white-space:pre-wrap;word-break:break-word;background:none;border:none;padding:0;border-radius:0;font-size:12px;}
.ms-details{margin:4px 0;}
.ms-summary{padding:2px 0px;cursor:pointer;font-weight:600;font-size:13px;color:var(--SmartThemeBodyColor,#ddd);transition:background 0.15s;user-select:none;}
.ms-summary::marker{color:var(--ms-accent);}
.ms-summary::-webkit-details-marker{color:var(--ms-accent);}
.ms-summary:hover{opacity:0.8;}
.ms-details-body{padding:2px 0 2px 16px;line-height:1.7;}
.ms-details-body>:first-child{margin-top:0!important;}
.ms-pv-meta{flex:1;display:flex;flex-wrap:wrap;gap:4px;align-items:center;min-width:0;}
.ms-pv-chip{display:inline-flex;align-items:center;gap:3px;padding:2px 8px;border-radius:10px;font-size:10px;color:var(--SmartThemeQuoteColor,#999);background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);white-space:nowrap;}
.ms-pv-chip i{font-size:9px;flex-shrink:0;}
.ms-pv-meta .ms-pv-chip{max-width:100%;min-width:0;box-sizing:border-box;}
.ms-pv-meta .ms-pv-chip-label{overflow:hidden;text-overflow:ellipsis;}
button.ms-pv-chip{margin:0;font-family:inherit;line-height:inherit;}
button.ms-pv-chip:hover{background:rgba(var(--ms-accent-rgb),0.12);border-color:var(--ms-accent);}
.ms-preview-actions{display:flex;gap:4px;padding:8px 14px;border-bottom:1px solid var(--SmartThemeBorderColor,#333);flex-wrap:wrap;}
#${PANEL_ID} #ms-toolbar:has(>.ms-pv-meta){padding-bottom:3px;}
#${PANEL_ID} #ms-toolbar:has(>.ms-pv-meta)+#ms-body>.ms-preview-actions{gap:2px;padding-top:2px;}
.ms-pa{padding:5px 12px;border:1px solid var(--SmartThemeBorderColor,#444);background:transparent;color:var(--SmartThemeBodyColor,#aaa);border-radius:8px;cursor:pointer;font-size:12px;font-family:inherit;transition:background 0.15s;display:flex;align-items:center;gap:5px;}
.ms-pa:hover{background:rgba(255,255,255,0.06);}
.ms-pa.starred{color:var(--ms-accent);}
.ms-pa.danger:hover{color:var(--ms-danger);border-color:var(--ms-danger);}
.ms-preview-send{display:flex;flex-wrap:wrap;gap:4px;width:100%;min-width:0;}
.ms-send-btn{flex:1;padding:8px 4px;border:1px solid var(--SmartThemeBorderColor,#444);background:rgba(255,255,255,0.03);color:var(--SmartThemeBodyColor,#ccc);border-radius:8px;cursor:pointer;font-size:13px;font-family:inherit;text-align:center;transition:background 0.15s;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}
.ms-preview-send>.ms-send-btn{flex:1 1 max-content;max-width:100%;white-space:normal;overflow-wrap:anywhere;text-overflow:clip;}
.ms-send-btn:hover{background:rgba(255,255,255,0.08);}
.ms-send-icon{pointer-events:none;vertical-align:-.125em;}
.ms-send-btn i,.ms-send-btn .ms-send-icon{margin-right:3px;}
.ms-form{padding:12px 14px;display:flex;flex-direction:column;gap:10px;}
.ms-form-edit{padding:10px 14px;display:flex;flex-direction:column;gap:8px;overflow-y:auto;min-height:0;flex:1;}
.ms-edit-fields{display:flex;flex-direction:column;gap:inherit;min-width:0;}
/* Keep edit actions outside the scrollport in fullscreen and above the soft keyboard. */
#${PANEL_ID}:is(.ms-panel-fullscreen,.ms-focus-mode,[data-ms-edit-keyboard]) #ms-body:has(>.ms-form-edit),
#${PANEL_ID} #ms-body:has(>.ms-form-edit.ms-edit-previewing){display:flex;flex-direction:column;min-height:0;overflow:hidden;}
#${PANEL_ID}:is(.ms-panel-fullscreen,.ms-focus-mode,[data-ms-edit-keyboard]) .ms-form-edit,
#${PANEL_ID} .ms-form-edit.ms-edit-previewing{overflow:hidden;}
#${PANEL_ID}:is(.ms-panel-fullscreen,.ms-focus-mode,[data-ms-edit-keyboard]) .ms-edit-fields,
#${PANEL_ID} .ms-edit-previewing .ms-edit-fields{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;scroll-behavior:auto;}
#${PANEL_ID}.ms-panel-fullscreen .ms-edit-fields>.ms-content-field,
#${PANEL_ID} .ms-edit-previewing .ms-edit-fields>.ms-content-field{flex:1 0 auto;}
#${PANEL_ID}.ms-panel-fullscreen #ms-edit-content{flex:1;max-height:none;resize:none;}
#ms-edit-preview-pane{flex:1 0 auto;min-height:180px;border:1px solid var(--SmartThemeBorderColor,#444);border-radius:0 0 8px 8px;padding:14px;}
.ms-edit-status{display:flex;align-items:center;gap:4px;flex-wrap:wrap;flex-shrink:0;}
.ms-edit-status>.ms-char-count{margin-left:auto;}
.ms-edit-preview-actions:not([hidden]){display:flex;gap:4px;flex-wrap:wrap;}
.ms-edit-preview-actions [aria-disabled="true"]{opacity:0.5;cursor:default;}
#ms-edit-content[hidden],.ms-edit-preview-actions[hidden]{display:none!important;}
#${PANEL_ID}[data-ms-edit-keyboard="content"] #ms-edit-content{min-height:min(180px,var(--ms-edit-keyboard-height,180px));max-height:var(--ms-edit-keyboard-height,180px);resize:none;}
#${PANEL_ID}[data-ms-kb]{box-sizing:border-box;}
.ms-form-edit::-webkit-scrollbar{width:5px;}
.ms-form-edit::-webkit-scrollbar-thumb{background:var(--SmartThemeBorderColor,#444);border-radius:4px;}
.ms-form-title{font-size:14px;font-weight:600;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-form-row{display:flex;gap:8px;flex-shrink:0;flex-wrap:wrap;}
.ms-field{display:flex;flex-direction:column;gap:3px;}
.ms-field label{font-size:12px;color:var(--SmartThemeQuoteColor,#888);font-weight:500;}
.ms-field input,.ms-field select,.ms-field textarea{appearance:none!important;-webkit-appearance:none!important;padding:7px 10px;background-color:var(--ms-themed-input-bg,var(--SmartThemeBlurTintColor,#222))!important;background-image:none!important;border:var(--ms-themed-input-border,1px solid var(--SmartThemeBorderColor,#444))!important;border-radius:var(--ms-themed-input-radius,8px)!important;box-shadow:var(--ms-themed-input-shadow,none)!important;color:var(--ms-themed-input-color,var(--SmartThemeBodyColor,#ccc))!important;font-size:13px;font-family:inherit;outline:none;width:100%;box-sizing:border-box;}
.ms-field input,.ms-field select{height:33px;}
.ms-field input:focus,.ms-field select:focus,.ms-field textarea:focus{border-color:var(--SmartThemeQuoteColor,#777);}
.ms-field textarea{min-height:180px;max-height:60vh;resize:vertical;line-height:1.6;border-radius:0 0 8px 8px;overflow-y:auto;width:100%!important;max-width:none!important;margin:0!important;box-sizing:border-box!important;}
.ms-content-field{position:relative!important;}
.ms-edit-scroll-top,.ms-edit-scroll-bottom{position:absolute;right:14px;width:28px;height:28px;border-radius:50%;background:transparent;border:none;color:var(--ms-accent,var(--SmartThemeBodyColor,#aaa));cursor:pointer;display:none;align-items:center;justify-content:center;font-size:14px;z-index:10;opacity:0.65;transition:opacity 0.2s,background 0.15s;-webkit-tap-highlight-color:transparent;touch-action:manipulation;}
.ms-edit-scroll-top{bottom:48px;}
.ms-edit-scroll-bottom{bottom:10px;}
.ms-edit-scroll-top:is(:hover,:active),.ms-edit-scroll-bottom:is(:hover,:active){background:rgba(var(--ms-accent-rgb,201,149,122),0.15);opacity:1;}
.ms-edit-scroll-top:focus-visible,.ms-edit-scroll-bottom:focus-visible{outline:2px solid var(--ms-accent);outline-offset:2px;}
.ms-edit-scroll-top.visible,.ms-edit-scroll-bottom.visible{display:flex;}
#${PANEL_ID} :is(.ms-edit-scroll-top,.ms-edit-scroll-bottom)>i{font-size:inherit!important;color:inherit!important;}
.ms-md-toolbar{display:flex;gap:2px;padding:2px 3px;background:var(--SmartThemeBlurTintColor,#222);border:1px solid var(--SmartThemeBorderColor,#444);border-bottom:none;border-radius:8px 8px 0 0;flex-wrap:wrap;flex-shrink:0;}
.ms-md-btn{width:24px;height:24px;border:none;background:transparent;color:var(--SmartThemeQuoteColor,#888);cursor:pointer;border-radius:4px;font-size:12px;display:flex;align-items:center;justify-content:center;transition:background 0.12s,color 0.12s;}
.ms-md-btn:hover{background:rgba(255,255,255,0.08);color:var(--SmartThemeBodyColor,#ddd);}
.ms-md-btn.active{background:rgba(var(--ms-accent-rgb),0.2);color:var(--ms-accent);}
.ms-md-sep{width:1px;height:18px;background:var(--SmartThemeBorderColor,#444);margin:0 2px;flex-shrink:0;}
.ms-char-count{font-size:11px;color:var(--SmartThemeQuoteColor,#666);text-align:right;padding:2px 4px;flex-shrink:0;}
.ms-form-btns{display:flex;justify-content:flex-end;gap:8px;flex-shrink:0;}
.ms-btn{padding:8px 20px;border:1px solid var(--SmartThemeBorderColor,#444);background:transparent;color:var(--SmartThemeBodyColor,#ccc);border-radius:8px;cursor:pointer;font-size:13px;font-family:inherit;transition:background 0.15s;}
.ms-btn:hover{background:rgba(255,255,255,0.06);}
.ms-btn.primary,.ms-tbtn.primary{background:var(--SmartThemeQuoteColor,#555);color:var(--SmartThemeBodyColor,#eee);border-color:var(--SmartThemeQuoteColor,#555);}
.ms-btn.primary:hover,.ms-tbtn.primary:hover{filter:brightness(1.15);}
.ms-btn.danger{color:var(--ms-danger);border-color:var(--ms-danger);}
.ms-btn.danger:hover{background:rgba(var(--ms-danger-rgb),0.12);}
.ms-tag-row{display:flex;flex-wrap:wrap;gap:5px;align-items:center;flex-shrink:0;}
#${PANEL_ID} #ms-edit-tags{--ms-edit-tag-height:22px;--ms-edit-tag-row-gap:5px;row-gap:var(--ms-edit-tag-row-gap);max-height:calc(4 * var(--ms-edit-tag-height) + 3 * var(--ms-edit-tag-row-gap));overflow-y:auto;align-content:flex-start;overscroll-behavior-y:contain;scrollbar-width:thin;}
#ms-edit-tags>.ms-tag-toggle{box-sizing:border-box;min-width:0;max-width:100%;height:var(--ms-edit-tag-height);line-height:14px;white-space:nowrap;}
#ms-edit-tags .ms-edit-tag-name{min-width:0;overflow:hidden;text-overflow:ellipsis;}
#ms-edit-tags .ms-tag-toggle>:not(.ms-edit-tag-name){flex-shrink:0;line-height:12px;}
.ms-tag-toggle{display:inline-flex;align-items:center;gap:3px;padding:3px 8px;border-radius:12px;font-size:11px;cursor:pointer;border:1px solid var(--SmartThemeBorderColor,#444);color:var(--SmartThemeQuoteColor,#888);background:transparent;transition:all 0.15s;user-select:none;}
.ms-tag-toggle:hover{border-color:var(--SmartThemeQuoteColor,#666);}
.ms-tag-toggle.active{color:#fff;border-color:transparent;}
.ms-tag-toggle.ms-tag-excluded{border-style:dashed;border-color:var(--ms-danger);color:var(--ms-danger);text-decoration:line-through;background:rgba(var(--ms-danger-rgb),0.05);}
.ms-filter-mode-btn.ms-mode-exclude-active{background:rgba(var(--ms-danger-rgb),0.15);color:var(--ms-danger);border-color:var(--ms-danger);}
.ms-tag-toggle .ms-tag-x{margin-left:2px;font-size:9px;opacity:0.6;}
.ms-add-tag-btn{padding:3px 8px;border-radius:12px;font-size:11px;cursor:pointer;border:1px dashed var(--SmartThemeBorderColor,#444);color:var(--SmartThemeQuoteColor,#666);background:transparent;}
.ms-add-tag-btn:hover{border-color:var(--SmartThemeQuoteColor,#888);color:var(--SmartThemeBodyColor,#aaa);}
.ms-filter-panel{padding:8px 12px;border-bottom:1px solid var(--SmartThemeBorderColor,#333);display:none;flex-direction:column;gap:6px;}
.ms-filter-panel.open{display:flex;}
.ms-filter-section{font-size:10px;color:var(--SmartThemeQuoteColor,#666);font-weight:600;text-transform:uppercase;margin-top:2px;}
.ms-gitem{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,0.03);}
.ms-gitem-color{width:16px;height:16px;border-radius:50%;flex-shrink:0;cursor:pointer;border:2px solid transparent;}
.ms-gitem-color:hover{border-color:rgba(255,255,255,0.3);}
.ms-gitem-name{flex:1;font-size:13px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ms-gitem-cnt{font-size:11px;color:var(--SmartThemeQuoteColor,#666);}
.ms-gitem-btn{width:26px;height:26px;border:none;background:transparent;color:var(--SmartThemeQuoteColor,#888);cursor:pointer;display:flex;align-items:center;justify-content:center;border-radius:6px;font-size:11px;transition:background 0.15s;}
.ms-gitem-btn:hover{background:rgba(255,255,255,0.08);color:var(--SmartThemeBodyColor,#ddd);}
.ms-gitem-btn.danger:hover{color:var(--ms-danger);}
.ms-gitem.ms-gitem-selected{background:rgba(var(--ms-accent-rgb),0.10);}
.ms-gitem-check{width:18px;height:18px;border:2px solid var(--SmartThemeBorderColor,#555);border-radius:4px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:10px;color:transparent;transition:all 0.15s;cursor:pointer;}
.ms-gitem.ms-gitem-selected .ms-gitem-check{background:var(--ms-accent);border-color:var(--ms-accent);color:#fff;}
.ms-color-picker{display:flex;gap:5px;flex-wrap:wrap;padding:8px 14px;}
.ms-color-opt{width:22px;height:22px;border-radius:50%;cursor:pointer;border:2px solid transparent;}
.ms-color-opt:hover{border-color:rgba(255,255,255,0.4);}
.ms-color-opt.selected{border-color:#fff;}
.ms-color-custom{background:conic-gradient(from 45deg,hsl(0,55%,68%),hsl(45,55%,68%),hsl(90,55%,68%),hsl(150,55%,68%),hsl(210,55%,68%),hsl(270,55%,68%),hsl(330,55%,68%),hsl(360,55%,68%))!important;position:relative;overflow:hidden;box-shadow:inset 0 0 2px rgba(0,0,0,0.3);}
.ms-color-custom input[type="color"]{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;border:none;padding:0;margin:0;}
.ms-color-custom::after{content:"+";color:#fff;font-size:13px;font-weight:bold;text-shadow:0 0 3px rgba(0,0,0,0.7);position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);pointer-events:none;line-height:1;}
.ms-color-custom.selected::after{content:"✓";}
.ms-color-inline{display:flex;gap:5px;flex-wrap:wrap;padding:6px 14px 6px 50px;border-bottom:1px solid rgba(255,255,255,0.03);background:rgba(255,255,255,0.02);}
.ms-check-item{display:flex;align-items:center;gap:8px;padding:2px 14px;cursor:pointer;transition:background 0.12s;font-size:13px;}
.ms-check-item:hover{background:rgba(255,255,255,0.03);}
.ms-export-opts-tight{display:flex;flex-direction:column;gap:2px;}
.ms-import-opt{padding:12px 14px;border:1px solid var(--SmartThemeBorderColor,#444);border-radius:8px;cursor:pointer;transition:background 0.15s,border-color 0.15s;margin-bottom:6px;}
.ms-import-opt:hover{background:rgba(255,255,255,0.04);border-color:var(--SmartThemeQuoteColor,#666);}
.ms-import-opt-title{font-size:13px;font-weight:500;color:var(--SmartThemeBodyColor,#ddd);}
.ms-import-opt-desc{font-size:11px;color:var(--SmartThemeQuoteColor,#777);margin-top:3px;}
.ms-dropdown{position:absolute;background:var(--ms-popup-bg,var(--SmartThemeBlurTintColor,#2a2a3a));border:1px solid var(--SmartThemeBorderColor,#444);border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,0.4);z-index:5002;min-width:140px;padding:4px 0;display:none;max-height:60vh;overflow-y:auto;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);}
.ms-dropdown::-webkit-scrollbar{width:4px;}
.ms-dropdown::-webkit-scrollbar-thumb{background:var(--SmartThemeBorderColor,#444);border-radius:4px;}
.ms-dropdown-item{padding:7px 14px;cursor:pointer;font-size:12px;color:var(--SmartThemeBodyColor,#ccc);transition:background 0.12s;white-space:nowrap;}
.ms-dropdown-item:hover{background:rgba(255,255,255,0.06);}
.ms-dropdown-item.active{color:var(--ms-accent);}
.ms-batch-tag-item{display:flex;align-items:center;gap:8px;padding:6px 12px;font-size:12px;border-bottom:1px solid rgba(255,255,255,0.04);}
.ms-batch-tag-item:last-child{border-bottom:none;}
.ms-batch-tag-info{flex:1;display:flex;align-items:center;gap:6px;min-width:0;}
.ms-batch-tag-cnt{font-size:10px;color:var(--SmartThemeQuoteColor,#777);white-space:nowrap;}
.ms-batch-tag-btn{width:24px;height:24px;border:1px solid var(--SmartThemeBorderColor,#444);background:transparent;color:var(--SmartThemeBodyColor,#aaa);cursor:pointer;display:flex;align-items:center;justify-content:center;border-radius:4px;font-size:10px;transition:background 0.12s;flex-shrink:0;}
.ms-batch-tag-btn:hover{background:rgba(255,255,255,0.08);}
.ms-batch-tag-btn.add-btn:hover{color:var(--ms-success);border-color:var(--ms-success);}
.ms-batch-tag-btn.rm-btn:hover{color:var(--ms-danger);border-color:var(--ms-danger);}
.ms-qp-item{border-bottom:1px solid rgba(255,255,255,0.05);}
.ms-qp-header{display:flex;align-items:center;padding:8px 14px;cursor:pointer;gap:8px;transition:background 0.12s;}
.ms-qp-header:hover{background:rgba(255,255,255,0.03);}
.ms-qp-header i.ms-qp-arrow{font-size:10px;color:var(--SmartThemeQuoteColor,#666);transition:transform 0.2s;width:14px;flex-shrink:0;}
.ms-qp-header i.ms-qp-arrow.open{transform:rotate(90deg);}
.ms-qp-header .ms-qp-title{flex:1;font-size:13px;color:var(--SmartThemeBodyColor,#ddd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-qp-body{display:none;padding:6px 14px 10px 36px;font-size:12px;color:var(--SmartThemeQuoteColor,#999);line-height:1.5;overflow-wrap:break-word;word-break:break-word;}
.ms-qp-body.open{display:block;}
.ms-qp-insert{margin-top:6px;padding:4px 10px;border:1px solid var(--SmartThemeBorderColor,#444);background:transparent;color:var(--SmartThemeBodyColor,#aaa);border-radius:6px;cursor:pointer;font-size:11px;font-family:inherit;}
.ms-qp-insert:hover{background:rgba(255,255,255,0.06);}
.ms-qp-popup{--ms-qp-chip-height:22px;--ms-qp-row-gap:3px;display:flex;gap:4px;padding:3px 6px;background:rgba(255,255,255,0.02);border:1px solid var(--SmartThemeBorderColor,#444);border-top:none;align-items:flex-start;flex-shrink:0;}
.ms-qp-chip-list{display:flex;flex:1;min-width:0;flex-wrap:wrap;align-items:center;align-content:flex-start;gap:var(--ms-qp-row-gap) 4px;padding:0 2px;max-height:calc(2 * var(--ms-qp-chip-height) + var(--ms-qp-row-gap));overflow-y:auto;overscroll-behavior-y:contain;scrollbar-width:thin;}
.ms-qp-popup-empty{font-size:12px;color:var(--SmartThemeQuoteColor,#666);font-style:italic;}
.ms-qp-chip{box-sizing:border-box;height:var(--ms-qp-chip-height);margin:0;padding:0 7px;border:1px solid var(--SmartThemeBorderColor,#444);background:rgba(255,255,255,0.04);color:var(--SmartThemeBodyColor,#ccc);border-radius:6px;cursor:pointer;font-size:11px;line-height:16px;font-family:inherit;transition:background 0.15s,border-color 0.15s,color 0.15s;white-space:nowrap;min-width:0;max-width:min(200px,100%);overflow:hidden;text-overflow:ellipsis;}
@media(max-width:768px){.ms-qp-chip{max-width:min(140px,100%);}}
.ms-qp-chip:hover{background:rgba(var(--ms-accent-rgb),0.12);border-color:var(--ms-accent);color:var(--ms-accent);}
.ms-qp-chip:active{transform:scale(0.95);}
.ms-qp-popup-manage{display:inline-flex;flex:none;align-items:center;min-height:var(--ms-qp-chip-height);font-size:11px;color:var(--SmartThemeQuoteColor,#777);cursor:pointer;margin-left:auto;white-space:nowrap;text-decoration:none;transition:color 0.15s;}
.ms-qp-popup-manage:hover{color:var(--SmartThemeBodyColor,#ccc);}
/* AI prompt presets reuse the quick-phrase disclosure rows inside a dialog. */
.ms-toolbar.ms-ai-preset-toolbar{padding:4px 0 5px;justify-content:flex-end;}
.ms-ai-preset-toolbar>[data-batch-preset-count]{margin-inline-end:auto;white-space:nowrap;}
.ms-ai-preset-toolbar .ms-tbtn{padding:4px 8px;font-size:11px;}
.ms-ai-preset-toolbar .ms-tbtn:focus-visible{outline:2px solid var(--ms-accent);outline-offset:1px;}
.ms-ai-preset-list .ms-qp-item{border:0;}
.ms-ai-preset-list .ms-qp-header{display:grid;grid-template-columns:minmax(0,1fr) 30px 30px;gap:3px;padding:5px 2px;cursor:default;}
.ms-ai-preset-list :is(.ms-qp-header,.ms-tbtn,.ms-card-qbtn):hover{background:transparent;}
.ms-ai-preset-list [aria-expanded="true"] .ms-qp-arrow,.ms-ai-preset-list button:hover .ms-qp-arrow{color:var(--ms-accent);}
.ms-ai-preset-list [data-batch-preset-action="preview"]{display:flex;align-items:center;gap:5px;min-width:0;min-height:30px;padding:0 4px;border:0;text-align:start;}
.ms-ai-preset-list .ms-qp-arrow{width:12px;}
.ms-ai-preset-list .ms-qp-title{min-width:0;}
.ms-ai-preset-list .ms-card-qbtn{width:30px;height:30px;font-size:11px;}
.ms-ai-preset-list button:focus-visible{outline:2px solid var(--ms-accent);outline-offset:-1px;}
.ms-ai-preset-list .ms-qp-body{margin:2px 6px 10px 23px;padding:0;white-space:pre-wrap;overflow:hidden;}
.ms-ai-preset-list .ms-qp-body.open{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:6;}
.ms-imp-preview{padding:8px 14px;background:rgba(255,255,255,0.02);border:1px solid var(--SmartThemeBorderColor,#333);border-radius:8px;margin:6px 0;}
.ms-imp-preview-title{font-size:12px;font-weight:600;color:var(--SmartThemeBodyColor,#ccc);margin-bottom:6px;}
.ms-imp-preview-list{font-size:11px;color:var(--SmartThemeQuoteColor,#999);line-height:1.6;}
.ms-imp-preview-list span{display:inline-block;padding:1px 6px;border-radius:3px;font-size:10px;color:#fff;margin:1px 2px;}
/* Batch import keeps the existing chrome and control styles; only layout is scoped here. */
#${PANEL_ID}:has(#ms-body>:is(.ms-bi-form,.ms-bi-preview-actions,.ms-bi-editor)){min-width:0;}
#${PANEL_ID}:not(.ms-panel-fullscreen,.ms-collapsed,.ms-focus-mode,.ms-fs-editor-mode,.ms-bd-editor-mode,.ms-modal-expand-mode):has(>.ms-fit-panel,>#ms-gp-popup.ms-bi-group-popup){height:var(--ms-overlay-panel-height,auto);translate:0 var(--ms-overlay-panel-shift,0px);}
#${PANEL_ID}:not(.ms-panel-fullscreen) #ms-body>.ms-bi-entry-menu{min-height:min(280px,48dvh);}
#${PANEL_ID}:not(.ms-panel-fullscreen) #ms-body>.ms-bi-input{min-height:min(370px,62dvh);}
#${PANEL_ID}:not(.ms-panel-fullscreen) #ms-body>.ms-bi-review{min-height:min(350px,56dvh);}
.ms-bi-form .ms-set-segbtn{flex-basis:0;}
.ms-bi-file-field{display:grid;gap:8px;min-width:0;}
.ms-imp-preview.ms-bi-file-chooser{box-sizing:border-box;min-height:154px;margin:0;border:0;border-radius:10px;padding:15px 12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;text-align:center;background:radial-gradient(ellipse at 50% 0%,rgba(var(--ms-accent-rgb),0.13),transparent 78%),color-mix(in srgb,var(--SmartThemeBodyColor,#ccc) 2.5%,transparent);}
.ms-bi-file-chooser .ms-set-ico{width:34px;height:34px;border-radius:9px;font-size:14px;}
.ms-bi-file-chooser .ms-imp-preview-title{margin:0;}
.ms-bi-file-selection{min-width:0;padding:0 4px;}
.ms-bi-file-selection:empty{display:none;}
.ms-bi-file-selection .ms-imp-preview-title{margin:0 0 3px;}
.ms-bi-file-selection ul{--ms-page-list-limit:128px;margin:0;padding:0 4px 0 0;list-style:none;scrollbar-width:thin;}
.ms-bi-file-selection li{display:flex;gap:6px;align-items:center;padding:2px 0;}
.ms-bi-file-selection li>i{flex-shrink:0;font-size:10px;opacity:.75;}
.ms-bi-file-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ms-bi-file-selection .ms-card-qbtn{flex-shrink:0;}
.ms-bi-file-selection .ms-card-qbtn:focus-visible{outline:2px solid var(--ms-accent);outline-offset:-2px;}
.ms-bi-file-selection .ms-card-qbtn:disabled{opacity:.5;cursor:default;}
#${PANEL_ID} #ms-gp-popup{box-sizing:border-box;}
#ms-gp-popup .ms-gp-list{box-sizing:border-box;}
#${PANEL_ID} .ms-footer:has(>:is(.ms-bi-footer-actions,.ms-ai-status)),.ms-card.ms-bi-row,.ms-preview-actions.ms-bi-preview-actions{border:0;}
.ms-bi-footer-actions{margin-left:auto;min-width:0;flex-wrap:wrap;gap:4px;}
.ms-bi-entry-menu .ms-set-row,#ms-batch-format-help,#ms-batch-request-suggestions,#ms-gp-popup.ms-bi-group-popup :is(.ms-gp-head,.ms-gp-foot){border:0;}
/* Existing-library organization uses the list cards, preview chips and form controls. */
.ms-lo-page .ms-imp-preview-title{margin:0;}
.ms-card.ms-lo-idea{align-items:flex-start;cursor:default;}
.ms-lo-idea>.ms-card-check{margin-top:3px;}
.ms-lo-idea .ms-card-info{min-width:0;}
.ms-lo-chips{margin-top:4px;}
.ms-lo-chips .ms-pv-chip{max-width:100%;min-width:0;}
.ms-lo-chips .ms-pv-chip-label{overflow:hidden;text-overflow:ellipsis;}
.ms-lo-compare{box-sizing:border-box;min-width:0;flex:1 0 100%;padding-left:24px;margin:0;}
.ms-lo-compare>summary{font-size:11px;font-weight:500;color:var(--SmartThemeQuoteColor,#999);}
.ms-lo-bodies{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:8px;padding-top:4px;}
.ms-lo-bodies .ms-field,.ms-lo-bodies textarea{min-width:0;max-width:100%;}
.ms-lo-bodies textarea{box-sizing:border-box;resize:vertical;}
/* A hidden mirror sizes both editors without moving the caret. */
#${PANEL_ID}.ms-panel-fullscreen .ms-lo-bodies{align-items:start;}
#${PANEL_ID}.ms-panel-fullscreen .ms-lo-bodies>.ms-field{display:grid;grid-template-columns:minmax(0,1fr);}
#${PANEL_ID}.ms-panel-fullscreen .ms-lo-bodies>.ms-field>label{grid-area:1/1;}
#${PANEL_ID}.ms-panel-fullscreen .ms-lo-bodies>.ms-field>textarea,
#${PANEL_ID}.ms-panel-fullscreen .ms-lo-bodies>.ms-field::after{
  grid-area:2/1;box-sizing:border-box;min-width:0;padding:7px 10px;
  font-family:inherit;font-size:13px;line-height:1.5;white-space:pre-wrap;overflow-wrap:break-word;
}
#${PANEL_ID}.ms-panel-fullscreen .ms-lo-bodies>.ms-field>textarea{min-height:5em;height:auto;max-height:none;overflow:hidden;resize:none;}
#${PANEL_ID}.ms-panel-fullscreen .ms-lo-bodies>.ms-field::after{
  content:attr(data-lo-text) " ";visibility:hidden;
  border:var(--ms-themed-input-border,1px solid transparent);border-color:transparent;
}
/* Reuse the export picker rows without its dividing lines or nested scrollbars. */
.ms-library-scope .ms-ls-toolbar{align-items:center;padding:2px 14px 8px;gap:8px 12px;}
.ms-ls-toolbar>.ms-check-item{padding:2px 0;white-space:nowrap;}
.ms-ls-toolbar>.ms-search{flex:1 1 150px;min-width:0;margin:0;}
.ms-library-scope .ms-exp-group-toggle{border-bottom:0;}
.ms-library-scope .ms-ls-folder{padding:4px 0;color:var(--SmartThemeQuoteColor,#888);}
.ms-library-scope .ms-ls-folder+.ms-exp-group-body{padding:0 0 2px 22px;}
.ms-ls-branch{display:flex;align-items:center;gap:5px;flex:1 1 auto;min-width:0;padding:0;border:0;background:none;color:inherit;font:inherit;font-size:13px;text-align:left;cursor:pointer;}
.ms-ls-folder .ms-ls-branch{font-size:12px;}
.ms-ls-ip,.ms-library-scope .ms-exp-gcnt{flex:none;font-size:10px;color:var(--SmartThemeQuoteColor,#888);}
.ms-ls-ip{color:var(--ms-accent);}
.ms-ls-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ms-library-scope .ms-ls-prompt{padding:3px 0;}
.ms-library-scope .ms-ls-in-series{padding-inline-start:18px;}
.ms-ls-series{display:flex;align-items:center;gap:4px;padding:5px 0 2px;font-size:11px;font-weight:500;color:var(--ms-accent);}
.ms-ls-series>i{flex:none;font-size:9px;}
.ms-ls-prompt-text{display:grid;min-width:0;}
.ms-ls-path{font-size:10px;color:var(--SmartThemeQuoteColor,#888);}
.ms-ls-results,.ms-ls-search-status{padding:0 14px;}
.ms-lo-scope>.ms-ai-status{margin-inline:14px;}
.ms-ls-search-status:empty{display:none;}
#${PANEL_ID} .ms-ls-check{box-sizing:border-box;margin:0;padding:0;}
#${PANEL_ID} .ms-ls-check:indeterminate{background:var(--ms-accent);border-color:var(--ms-accent);}
#${PANEL_ID} input.ms-ls-check:indeterminate::after{content:""!important;position:absolute!important;top:50%!important;left:50%!important;width:7px;height:2px;border-radius:2px;background:#fff;transform:translate(-50%,-50%)!important;}
#${PANEL_ID} .ms-ls-check:focus-visible,.ms-ls-branch:focus-visible,.ms-ls-toolbar>.ms-search:focus-visible{outline:2px solid var(--ms-accent);outline-offset:2px;}
#${PANEL_ID} #ms-footer:has([data-action="library-organize"],[data-batch="library-organize"]){container-type:inline-size;}
@container (max-width:425px){
  .ms-footer-btns:has([data-action="library-organize"]) a{font-size:0;}
  .ms-footer-btns:has([data-action="library-organize"]) a i{font-size:12px;}
  .ms-batch-bar:has([data-batch="library-organize"]) .ms-btn-label{display:none;}
}
.ms-lo-footer-actions{flex-shrink:1;max-width:100%;}
.ms-lo-pager{align-items:center;justify-content:center;padding:4px 0;}
.ms-bi-format-example{margin:3px 0 8px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65;}
.ms-macro-info .ms-bi-format-example code{display:block;white-space:inherit;line-height:inherit;}
.ms-bi-format-example:last-child{margin-bottom:0;}
.ms-bi-footer-actions .ms-tbtn:disabled,.ms-bi-review-tools .ms-tbtn:disabled{opacity:.5;cursor:default;}
.ms-form.ms-bi-review-tools{padding-top:8px;padding-bottom:8px;gap:8px;}
.ms-bi-preview-search{flex:1 0 100%;min-width:0;display:flex;align-items:center;gap:6px;}
.ms-bi-preview-search[hidden],.ms-bi-review-pager[hidden],.ms-bi-audit [hidden]{display:none!important;}
.ms-bi-preview-search .ms-search{width:0;min-width:0;}
.ms-bi-preview-search input::-webkit-search-cancel-button{display:none;}
.ms-bi-preview-search [role="status"]{flex-shrink:0;white-space:nowrap;font-variant-numeric:tabular-nums;}
.ms-bi-preview-search [role="status"]:empty{display:none;}
#${PANEL_ID} .ms-footer:has(>#ms-batch-review-pager){flex-wrap:wrap!important;overflow:visible;}
#${PANEL_ID} .ms-footer:has(>#ms-batch-review-pager)>.ms-bi-footer-actions{flex:0 1 auto;max-width:100%;justify-content:flex-end;}
.ms-bi-review-pager{display:flex;align-items:center;gap:4px;flex:none;white-space:nowrap;font-variant-numeric:tabular-nums;}
.ms-bi-review-pager .ms-hbtn:disabled{opacity:.35;cursor:default;background:transparent;}
.ms-bi-audit{display:grid;gap:10px;min-width:0;}
.ms-bi-audit-list{display:grid;gap:5px;}
.ms-bi-audit-message{overflow-wrap:anywhere;}
.ms-bi-audit-message:empty{display:none;}
.ms-bi-audit :is(.ms-ai-status,.ms-details,.ms-modal-message){margin:0;}
.ms-bi-audit-actions{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;}
.ms-bi-audit .ms-ai-response-text{box-sizing:border-box;max-height:min(24dvh,180px);min-height:0;overflow:auto;}
.ms-bi-audit-badge{font-weight:600;color:var(--ms-accent);}
.ms-bi-audit-tools{align-items:center;justify-content:space-between;}
.ms-bi-audit-tools>.ms-imp-preview-title{margin:0;}
.ms-bi-audit-buttons{display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:0;}
.ms-bi-audit-buttons>[data-reorg-raw]:empty{display:none;}
.ms-bi-audit-scope{display:grid;gap:4px;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--ms-accent) 9%,transparent);}
.ms-bi-batch-audit .ms-bi-review-pager{justify-self:start;}
.ms-bi-audit-finding>.ms-summary{display:flex;align-items:baseline;gap:7px;flex-wrap:wrap;}
.ms-bi-audit-finding>.ms-summary::before{content:"";flex:none;align-self:center;width:5px;height:5px;border-right:1px solid var(--ms-accent);border-bottom:1px solid var(--ms-accent);transform:rotate(-45deg);}
.ms-bi-audit-finding[open]>.ms-summary::before{transform:rotate(45deg);}
.ms-bi-audit-finding-title{flex:1 1 8em;min-width:0;overflow-wrap:anywhere;}
.ms-bi-audit-finding-status{flex:none;font-size:11px;font-weight:600;opacity:.75;}
.ms-bi-audit-finding-body{display:grid;gap:5px;padding-block:6px 3px;overflow-wrap:anywhere;}
.ms-bi-audit-finding-body pre{margin:0;}
.ms-bi-reorg-text{white-space:pre-wrap;overflow-wrap:anywhere;}
.ms-bi-source-search-toggle{height:26px;padding:0 7px;display:inline-flex;align-items:center;gap:5px;border-color:transparent;}
.ms-bi-source-search-toggle:disabled{opacity:.45;cursor:default;}
.ms-bi-source-search-form{display:grid;gap:7px;min-width:0;}
.ms-bi-source-search-form .ms-field{min-width:0;margin:0;}
.ms-bi-source-search-form select{max-width:100%;text-overflow:ellipsis;}
.ms-bi-source-search-input{display:flex;align-items:center;gap:6px;}
.ms-bi-source-search-input .ms-search{min-width:0;width:0;flex:1 1 auto;}
.ms-bi-source-search-input .ms-tbtn{flex:none;}
.ms-bi-source-hit>.ms-summary{min-width:0;}
.ms-bi-source-name,.ms-bi-source-snippet{display:block;min-width:0;overflow-wrap:anywhere;}
.ms-bi-source-name{font-weight:600;}
.ms-bi-source-snippet{font-size:12px;font-weight:400;white-space:pre-wrap;}
.ms-bi-source-snippet mark{background:rgba(var(--ms-accent-rgb),.2);color:inherit;border-bottom:1px solid var(--ms-accent);}
.ms-bi-text-source{margin-top:10px;padding:11px 12px;border-radius:8px;background:color-mix(in srgb,var(--SmartThemeBodyColor,#ccc) 4%,transparent);}
.ms-bi-text-source-name{font-size:12px;line-height:1.55;overflow-wrap:anywhere;}
.ms-bi-text-source-name i{color:var(--ms-accent);margin-right:3px;}
.ms-bi-text-actions{margin-top:12px;flex-wrap:wrap;}
.ms-bi-text-actions .ms-tbtn:not(.primary){background:color-mix(in srgb,var(--SmartThemeBodyColor,#ccc) 5%,transparent);}
.ms-bi-text-actions .ms-tbtn:not(.primary):hover{background:color-mix(in srgb,var(--SmartThemeBodyColor,#ccc) 10%,transparent);}
.ms-bi-text-actions .ms-tbtn:focus-visible{outline:2px solid var(--ms-accent);outline-offset:2px;}
.ms-bi-ai-label{display:inline-grid;}
.ms-bi-ai-label>span{grid-area:1/1;}
.ms-bi-ai-label>span[aria-hidden="true"]{visibility:hidden;}
.ms-bi-review-tools>.ms-details{margin:0;}
/* Shared options for library organize and batch import. */
.ms-bi-recognize-options{margin-block:6px;}
.ms-bi-recognize-options .ms-set-row{padding:5px 0;border:0;}
.ms-bi-recognize-options .ms-set-main{min-width:0;overflow-wrap:anywhere;}
.ms-bi-recognize-options .ms-switch input:disabled+.ms-switch-slider{opacity:.46;cursor:default;}
.ms-bi-recognize-options .ms-tbtn.ms-bi-ai-tag-disclosure{display:inline-flex;align-items:center;gap:5px;padding:4px 6px;border:0;border-radius:5px;font-size:11px;line-height:1.2;color:var(--SmartThemeQuoteColor,#888);}
.ms-bi-ai-tag-disclosure i{font-size:9px;}
.ms-bi-ai-tag-disclosure[aria-expanded="true"] i{transform:rotate(180deg);}
.ms-bi-ai-tag-panel{margin:2px 0 5px;}
.ms-bi-ai-tag-tools{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:4px;margin-bottom:4px;}
.ms-bi-ai-tag-tools .ms-tbtn{padding:2px 7px;font-size:10px;line-height:1.45;}
.ms-bi-recognize-options :is(.ms-tbtn.ms-bi-ai-tag-disclosure,.ms-bi-ai-tag-tools .ms-tbtn):hover{background:transparent;color:var(--ms-accent);}
.ms-tag-row.ms-bi-ai-tag-list{--ms-page-list-limit:min(120px,25dvh);align-content:flex-start;scrollbar-width:thin;padding:2px;}
.ms-tag-toggle.ms-bi-ai-tag{position:relative;box-sizing:border-box;max-width:100%;margin:0;line-height:1.35;border-style:dashed;}
.ms-bi-ai-tag span{min-width:0;overflow-wrap:anywhere;}
.ms-bi-ai-tag i{visibility:hidden;font-size:8px;}
.ms-bi-ai-tag:has(>input:checked){border-style:solid;border-color:rgba(var(--ms-accent-rgb),.42);color:var(--SmartThemeBodyColor,#ddd);}
.ms-bi-ai-tag:has(>input:checked) i{visibility:visible;color:var(--ms-accent);}
#${PANEL_ID} .ms-bi-ai-tag>input[type="checkbox"]{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;}
.ms-bi-ai-tag:has(>input:focus-visible),.ms-bi-ai-tag-tools .ms-tbtn:focus-visible,.ms-bi-ai-tag-disclosure:focus-visible{outline:2px solid var(--ms-accent);outline-offset:-2px;}
.ms-bi-ai-notes{margin-top:8px;}
.ms-bi-ai-notes-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:3px 8px;}
.ms-bi-ai-notes-head>label{color:var(--SmartThemeBodyColor,#ddd);font-weight:600;}
.ms-bi-ai-notes-head>label>span{font-size:11px;font-weight:400;color:var(--SmartThemeQuoteColor,#888);white-space:nowrap;}
.ms-bi-ai-notes-actions{display:flex;align-items:center;gap:4px;margin-inline-start:auto;}
.ms-bi-ai-notes-head .ms-md-btn:hover{background:transparent;}
.ms-bi-ai-notes-head .ms-md-btn[aria-expanded="true"]{color:var(--ms-accent);}
.ms-bi-ai-notes-head .ms-md-btn:focus-visible{outline:2px solid var(--ms-accent);outline-offset:1px;}
.ms-bi-ai-prompt-input{display:flex;flex-direction:column;min-width:0;}
.ms-bi-ai-preset-popup.ms-qp-popup{padding:2px 0 4px;background:transparent;border:0;}
.ms-bi-ai-preset-popup[hidden]{display:none;}
.ms-bi-ai-preset-chips .ms-qp-chip:not(:hover){background:transparent;}
.ms-bi-ai-preset-popup .ms-qp-popup-manage{background:transparent;border:0;border-radius:4px;font-family:inherit;gap:3px;padding:0 5px;}
.ms-bi-ai-preset-popup :is(.ms-qp-chip,.ms-qp-popup-manage):focus-visible{outline:2px solid var(--ms-accent);outline-offset:-1px;}
/* Leave room for all six rows plus padding and border on short viewports. */
.ms-bi-ai-notes .ms-modal-textarea{margin-top:0;min-height:50px;max-height:max(30dvh,calc(6lh + 20px));}
.ms-bi-ai-notes .ms-modal-textarea:focus-visible{outline:2px solid var(--ms-accent);outline-offset:2px;}
@media(prefers-reduced-motion:reduce){
  .ms-bi-recognize-options .ms-switch-slider,
  .ms-bi-recognize-options .ms-switch-slider::before{transition:none;}
}
.ms-bi-ai-error:not(:empty){margin-top:6px;color:var(--ms-danger);}
#ms-batch-request-suggestions[aria-disabled="true"]{opacity:.5;cursor:default;}
#ms-batch-recognize-error:empty{display:none;}
.ms-bi-source-row{align-items:center;gap:4px 8px;margin-top:4px;}
.ms-bi-source-name{flex:1 1 100px;min-width:0;}
.ms-bi-form :is(.ms-imp-preview-list,.ms-import-opt-title),.ms-bi-row .ms-card-meta{overflow-wrap:anywhere;}
.ms-bi-source-excerpt.ms-preview-content{padding:0;}
.ms-bi-option-actions{margin-top:4px;}
.ms-bi-detail-meta .ms-pv-chip{max-width:100%;box-sizing:border-box;min-width:0;}
.ms-bi-detail-meta .ms-pv-chip-label{overflow:hidden;text-overflow:ellipsis;}
/* A suggested folder can mark a chip itself or its wrapper. */
:is(.ms-lo-new-folder,.ms-bi-new-folder){display:inline-flex;max-width:100%;min-width:0;}
:is(.ms-lo-new-folder,.ms-bi-new-folder):not(:has(.ms-pv-chip)),:is(.ms-lo-new-folder,.ms-bi-new-folder) .ms-pv-chip{
  box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;max-width:100%;min-width:0;
  padding:2px 8px;border:1px solid color-mix(in srgb,var(--ms-accent) 35%,transparent);border-radius:999px;
  background:color-mix(in srgb,var(--ms-accent) 10%,transparent);color:var(--SmartThemeBodyColor,#ddd);
  font-size:11px;line-height:1.4;white-space:normal;overflow-wrap:anywhere;
}
.ms-bi-json-map>.ms-form{padding-top:6px;}
.ms-ai-status{display:flex;align-items:center;gap:10px;min-width:0;max-width:100%;box-sizing:border-box;line-height:1.45;}
.ms-footer>.ms-ai-status{flex:1 1 auto;}
.ms-ai-status-message{display:flex;flex:1 1 auto;align-items:center;gap:7px;min-width:0;overflow-wrap:anywhere;}
.ms-ai-status-message>i{flex:none;color:var(--ms-accent);}
.ms-ai-status-message>span{min-width:0;}
.ms-ai-status:is(.ms-ai-status-notice,.ms-ai-status-activity){
  padding:5px 8px;border:1px solid color-mix(in srgb,var(--ms-accent) 25%,transparent);border-radius:8px;
  background:color-mix(in srgb,var(--ms-accent) 8%,transparent);color:var(--SmartThemeBodyColor,#ccc);font-size:12px;
}
.ms-ai-status-activity{font-variant-numeric:tabular-nums;}
.ms-ai-status-actions{display:flex;flex:none;align-items:center;gap:5px;}
.ms-bi-review-tools>.ms-ai-status{flex-wrap:wrap;row-gap:5px;}
.ms-bi-review-tools>.ms-ai-status>.ms-ai-status-message{flex-basis:10em;}
.ms-bi-review-tools>.ms-ai-status>.ms-ai-status-actions{margin-inline-start:auto;}
.ms-ai-status-actions>.ms-tbtn{
  display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:28px;padding:3px 8px;margin:0;
  font-size:12px;line-height:1.2;white-space:nowrap;
}
.ms-ai-status-actions>.ms-ai-response-btn{min-width:28px;padding-inline:5px;}
.ms-ai-status-actions>.ms-ai-continue-btn:not(.ms-ai-stop-btn){
  border-color:color-mix(in srgb,var(--ms-accent) 48%,transparent);background:color-mix(in srgb,var(--ms-accent) 14%,transparent);
}
.ms-ai-status-actions>.ms-ai-continue-btn:not(.ms-ai-stop-btn,:disabled):hover{background:color-mix(in srgb,var(--ms-accent) 24%,transparent);}
.ms-ai-status-actions>.ms-ai-stop-btn{
  border-color:color-mix(in srgb,var(--ms-danger) 58%,transparent);background:color-mix(in srgb,var(--ms-danger) 16%,transparent);
}
.ms-ai-status-actions>.ms-ai-stop-btn:hover{background:color-mix(in srgb,var(--ms-danger) 29%,transparent);}
.ms-ai-status-actions>.ms-tbtn:focus-visible{outline:2px solid var(--ms-accent);outline-offset:2px;}
.ms-ai-response-text{margin:8px 0 0;padding:10px 12px;border:1px solid var(--SmartThemeBorderColor,#444);border-radius:8px;background:rgba(127,127,127,.08);font:12px/1.6 ui-monospace,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;}
.ms-bi-read-progress{flex:1 1 0;min-width:0;}
#ms-batch-read-progress{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;}
.ms-bi-read-status{display:flex;align-items:baseline;justify-content:space-between;gap:8px;overflow-wrap:anywhere;}
#ms-batch-read-percent{flex-shrink:0;font-variant-numeric:tabular-nums;}
#ms-batch-read-bar{display:block;width:100%;height:6px;margin:4px 0 0;accent-color:var(--ms-accent);}
#${PANEL_ID} #ms-batch-paste{min-height:0;}
#${PANEL_ID} .ms-bi-row>button.ms-card-check{padding:0;background:transparent;border:2px solid var(--SmartThemeBorderColor,#555);color:transparent;cursor:pointer;}
#${PANEL_ID} .ms-bi-row>button.ms-card-check[aria-pressed="true"]{background:var(--ms-accent);border-color:var(--ms-accent);color:#fff;}
#${PANEL_ID} :is(.ms-bi-row>button.ms-card-check,.ms-edit-tag-tab):focus-visible{outline:2px solid var(--ms-accent);outline-offset:2px;}
.ms-edit-tags-empty{font-size:11px;color:var(--SmartThemeQuoteColor,#888);}
.ms-exp-group-toggle{display:flex;align-items:center;gap:8px;padding:6px 14px;cursor:pointer;transition:background 0.12s;border-bottom:1px solid rgba(255,255,255,0.04);}
.ms-exp-group-toggle:hover{background:rgba(255,255,255,0.03);}
.ms-exp-group-toggle i.ms-exp-arrow{font-size:10px;color:var(--SmartThemeQuoteColor,#666);transition:transform 0.2s;width:14px;flex-shrink:0;}
.ms-exp-group-toggle i.ms-exp-arrow.open{transform:rotate(90deg);}
.ms-exp-group-body{display:none;padding:4px 14px 8px 40px;font-size:11px;color:var(--SmartThemeQuoteColor,#888);line-height:1.6;--ms-page-list-limit:150px;}
.ms-exp-group-body.open{display:block;}
.ms-exp-group-body::-webkit-scrollbar{width:4px;}
.ms-exp-group-body::-webkit-scrollbar-thumb{background:var(--SmartThemeBorderColor,#444);border-radius:4px;}
.ms-exp-prompt-item{padding:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-reorder-item{display:flex;align-items:center;gap:8px;padding:8px 14px;border-bottom:1px solid rgba(255,255,255,0.04);transition:background 0.12s;}
.ms-reorder-item:hover{background:rgba(255,255,255,0.03);}
.ms-reorder-item.ms-drag-over{box-shadow:inset 0 2px 0 0 var(--ms-accent);}
.ms-reorder-section-header.ms-drag-over{box-shadow:inset 0 0 0 2px var(--ms-accent);background:rgba(var(--ms-accent-rgb),0.12)!important;}
.ms-sub-section-grip:active{cursor:grabbing!important;}
.ms-char-section-grip:active{cursor:grabbing!important;}
.ms-reorder-grip{cursor:grab;color:var(--SmartThemeQuoteColor,#555);font-size:12px;flex-shrink:0;padding:4px;touch-action:none;}
.ms-reorder-grip:active{cursor:grabbing;}
.ms-reorder-name{flex:1;font-size:13px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ms-reorder-arrows{display:flex;gap:2px;flex-shrink:0;}
.ms-reorder-arrows button{width:26px;height:26px;border:none;background:transparent;color:var(--SmartThemeQuoteColor,#888);cursor:pointer;display:flex;align-items:center;justify-content:center;border-radius:6px;font-size:11px;transition:background 0.15s;}
.ms-reorder-arrows button:hover{background:rgba(255,255,255,0.08);color:var(--SmartThemeBodyColor,#ddd);}
.ms-history-item{display:flex;align-items:flex-start;gap:10px;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,0.04);cursor:pointer;transition:background 0.12s;}
.ms-history-item:hover{background:rgba(255,255,255,0.04);}
.ms-history-info{flex:1;min-width:0;}
.ms-history-title{font-size:12px;font-weight:500;color:var(--SmartThemeBodyColor,#ddd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-history-date{font-size:10px;color:var(--SmartThemeQuoteColor,#666);margin-top:2px;}
.ms-history-preview{font-size:11px;color:var(--SmartThemeQuoteColor,#777);margin-top:3px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.ms-history-actions{display:flex;gap:2px;flex-shrink:0;}
.ms-diff-header{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--SmartThemeBorderColor,#333);flex-wrap:wrap;}
.ms-diff-label{padding:4px 10px;border-radius:6px;font-size:11px;font-weight:600;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;}
.ms-diff-label.old{background:rgba(238,85,85,0.10);color:#e88;}
.ms-diff-label.new{background:rgba(92,184,92,0.10);color:#7dce7d;}
.ms-diff-meta{padding:8px 14px;border-bottom:1px solid var(--SmartThemeBorderColor,#333);font-size:12px;color:var(--SmartThemeBodyColor,#ccc);}
.ms-diff-del-text{color:#e88;text-decoration:line-through;}
.ms-diff-add-text{color:#7dce7d;}
.ms-diff-stats{display:flex;align-items:center;gap:12px;padding:8px 14px;border-bottom:1px solid var(--SmartThemeBorderColor,#333);font-size:11px;flex-wrap:wrap;}
.ms-diff-stat-add{color:#7dce7d;}
.ms-diff-stat-del{color:#e88;}
.ms-diff-stat-same{color:var(--SmartThemeQuoteColor,#888);}
.ms-diff-toggle{padding:2px 8px;border:1px solid var(--SmartThemeBorderColor,#444);background:transparent;color:var(--SmartThemeQuoteColor,#888);border-radius:4px;cursor:pointer;font-size:10px;font-family:inherit;margin-left:auto;transition:background 0.15s,color 0.15s;}
.ms-diff-toggle:hover{background:rgba(255,255,255,0.06);color:var(--SmartThemeBodyColor,#ccc);}
.ms-diff-toggle.active{background:rgba(var(--ms-accent-rgb),0.15);color:var(--ms-accent);border-color:var(--ms-accent);}
.ms-diff-body{padding:0;font-size:12px;line-height:1.7;}
.ms-diff-line{display:flex;padding:1px 14px;min-height:22px;align-items:flex-start;transition:background 0.1s;}
.ms-diff-line.add{background:rgba(92,184,92,0.06);}
.ms-diff-line.del{background:rgba(238,85,85,0.06);}
.ms-diff-line.add:hover{background:rgba(92,184,92,0.12);}
.ms-diff-line.del:hover{background:rgba(238,85,85,0.12);}
.ms-diff-sign{width:20px;flex-shrink:0;text-align:center;font-weight:700;font-size:13px;line-height:1.7;user-select:none;}
.ms-diff-line.add .ms-diff-sign{color:#7dce7d;}
.ms-diff-line.del .ms-diff-sign{color:#e88;}
.ms-diff-line.same .ms-diff-sign{color:transparent;}
.ms-diff-text{flex:1;white-space:pre-wrap;word-break:break-word;overflow-wrap:break-word;}
.ms-diff-line.add .ms-diff-text{color:#7dce7d;}
.ms-diff-line.del .ms-diff-text{color:#e88;text-decoration:line-through;opacity:0.8;}
.ms-diff-line.same .ms-diff-text{color:var(--SmartThemeBodyColor,#ccc);opacity:0.45;}
.ms-diff-body.ms-diff-changes-only .ms-diff-line.same{display:none;}
#${PANEL_ID} input[type="search"]{-webkit-appearance:none!important;appearance:none!important;}
#${PANEL_ID} input[type="search"]::-webkit-search-cancel-button,#${PANEL_ID} input[type="search"]::-webkit-search-decoration,#${PANEL_ID} input[type="search"]::-webkit-search-results-button,#${PANEL_ID} input[type="search"]::-webkit-search-results-decoration{-webkit-appearance:none!important;appearance:none!important;display:none!important;}
#${PANEL_ID} input::-webkit-calendar-picker-indicator,#${PANEL_ID} input::-webkit-list-button{-webkit-appearance:none!important;appearance:none!important;display:none!important;opacity:0!important;}
#${PANEL_ID} input[type="checkbox"]{-webkit-appearance:none;appearance:none;width:16px;height:16px;border:2px solid var(--SmartThemeBorderColor,#555);border-radius:4px;background:transparent;cursor:pointer;position:relative;flex-shrink:0;transition:all 0.15s;vertical-align:middle;}
#${PANEL_ID} input[type="checkbox"]:checked{background:var(--ms-accent);border-color:var(--ms-accent);}
#${PANEL_ID} input[type="checkbox"]::before{content:none!important;}
#${PANEL_ID} input[type="checkbox"]::after{content:none!important;}
#${PANEL_ID} input[type="checkbox"]:checked::after{content:"\\2713"!important;position:absolute!important;top:50%!important;left:50%!important;transform:translate(-50%,-50%)!important;color:#fff!important;font-size:10px!important;font-weight:bold!important;line-height:1!important;}#${PANEL_ID} input[type="checkbox"]:hover{border-color:var(--ms-accent);}
#${PANEL_ID} input[type="checkbox"]:disabled{opacity:0.4;cursor:default;}
#${PANEL_ID} input[type="checkbox"]:disabled:hover{border-color:var(--SmartThemeBorderColor,#555);}
#${PANEL_ID}.ms-drag-hover::before{content:"";position:absolute;inset:0;background:rgba(var(--ms-accent-rgb),0.08);border:2px dashed var(--ms-accent);border-radius:10px;z-index:5010;pointer-events:none;}
#${PANEL_ID}.ms-drag-hover::after{content:"\\f56f";font-family:"Font Awesome 6 Free";font-weight:900;position:absolute;top:42%;left:50%;transform:translate(-50%,-50%);color:var(--ms-accent);font-size:32px;z-index:5011;pointer-events:none;opacity:0.7;}
.ms-stats-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px 14px;}
.ms-stats-card{background:rgba(255,255,255,0.03);border:1px solid var(--SmartThemeBorderColor,#333);border-radius:10px;padding:14px 6px;display:flex;flex-direction:column;align-items:center;gap:4px;overflow:hidden;}
.ms-stats-card .ms-stat-value{font-size:24px;font-weight:700;color:var(--SmartThemeBodyColor,#eee);line-height:1;}
.ms-stats-card .ms-stat-label{font-size:10px;color:var(--SmartThemeQuoteColor,#888);text-transform:uppercase;letter-spacing:0.05em;}
.ms-stats-card .ms-stat-icon{font-size:16px;margin-bottom:2px;opacity:0.5;}
.ms-stats-section{padding:14px 14px 6px 0;font-size:13px;font-weight:600;color:var(--SmartThemeBodyColor,#ddd);letter-spacing:0.02em;text-transform:none;display:flex;align-items:center;gap:8px;}
.ms-stats-section::before{content:"";display:inline-block;width:3px;height:14px;background:var(--ms-accent);border-radius:2px;flex-shrink:0;}
.ms-stats-rank{padding:0 14px;}
.ms-stats-rank-item{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.04);}
.ms-stats-rank-item:last-child{border-bottom:none;}
.ms-stats-rank-pos{width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;flex-shrink:0;}
.ms-stats-rank-pos.gold{background:rgba(255,215,0,0.15);color:#ffd700;}
.ms-stats-rank-pos.silver{background:rgba(192,192,192,0.12);color:#c0c0c0;}
.ms-stats-rank-pos.bronze{background:rgba(205,127,50,0.12);color:#cd7f32;}
.ms-stats-rank-pos.normal{background:rgba(255,255,255,0.05);color:var(--SmartThemeQuoteColor,#888);}
.ms-stats-rank-info{flex:1;min-width:0;}
.ms-stats-rank-name{font-size:12px;color:var(--SmartThemeBodyColor,#ddd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-stats-rank-meta{font-size:10px;color:var(--SmartThemeQuoteColor,#777);margin-top:1px;}
.ms-stats-rank-bar-wrap{width:60px;height:6px;background:rgba(255,255,255,0.06);border-radius:3px;overflow:hidden;flex-shrink:0;}
.ms-stats-rank-bar{height:100%;border-radius:3px;background:var(--ms-accent);transition:width 0.4s ease;}
.ms-stats-rank-count{font-size:11px;color:var(--SmartThemeQuoteColor,#888);flex-shrink:0;min-width:28px;text-align:right;}
.ms-stats-group-bar{display:flex;height:8px;border-radius:4px;overflow:hidden;margin:8px 14px 4px;}
.ms-stats-group-seg{height:100%;transition:width 0.4s ease;min-width:2px;}
.ms-stats-group-legend{display:flex;flex-wrap:wrap;gap:6px;padding:4px 14px 10px;font-size:10px;color:var(--SmartThemeQuoteColor,#888);}
.ms-stats-group-legend-item{display:flex;align-items:center;gap:4px;}
.ms-stats-group-legend-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;}
.ms-stats-empty{text-align:center;padding:20px 14px;color:var(--SmartThemeQuoteColor,#555);font-size:12px;font-style:italic;}
.ms-series-group{border-bottom:1px solid rgba(255,255,255,0.05);}
.ms-series-check{width:18px;height:18px;border:2px solid var(--SmartThemeBorderColor,#555);border-radius:4px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:10px;color:transparent;transition:all 0.15s;cursor:pointer;}
.ms-series-check.ms-sc-all{background:var(--ms-accent);border-color:var(--ms-accent);color:#fff;}
.ms-series-check.ms-sc-some{border-color:var(--ms-accent);color:var(--ms-accent);}
.ms-series-header{display:flex;align-items:center;padding:6px 14px 6px 10px;cursor:pointer;gap:6px;transition:background 0.12s;}
.ms-series-header:hover{background:rgba(255,255,255,0.03);}
.ms-series-arrow{font-size:9px;color:var(--SmartThemeQuoteColor,#666);transition:transform 0.2s;width:10px;flex-shrink:0;}
.ms-series-arrow.open{transform:rotate(90deg);}
.ms-series-title{flex:1;min-width:0;overflow-wrap:anywhere;font-size:12px;color:var(--SmartThemeBodyColor,#ddd);font-weight:500;}
.ms-series-cnt{font-size:10px;color:var(--SmartThemeQuoteColor,#777);flex-shrink:0;}
.ms-series-body{display:none;border-left:2px solid rgba(var(--ms-accent-rgb),0.2);margin-left:14px;}
.ms-series-body.open{display:block;}
.ms-find-bar{display:flex;align-items:center;gap:4px;padding:4px 6px;background:var(--SmartThemeBlurTintColor,#222);border:1px solid var(--SmartThemeBorderColor,#444);border-bottom:none;flex-shrink:0;flex-wrap:wrap;}
.ms-find-input{appearance:none!important;-webkit-appearance:none!important;flex:1;padding:4px 8px;background-color:var(--ms-themed-input-bg,rgba(255,255,255,0.05))!important;background-image:none!important;border:var(--ms-themed-input-border,1px solid var(--SmartThemeBorderColor,#444))!important;border-radius:var(--ms-themed-input-radius,4px)!important;box-shadow:var(--ms-themed-input-shadow,none)!important;color:var(--ms-themed-input-color,var(--SmartThemeBodyColor,#ccc))!important;font-size:12px;font-family:inherit;outline:none;min-width:60px;}
.ms-find-input:focus{border-color:var(--SmartThemeQuoteColor,#666);}
.ms-find-count{font-size:11px;color:var(--SmartThemeQuoteColor,#888);white-space:nowrap;min-width:32px;text-align:center;flex-shrink:0;}
.ms-find-count.no-match{color:var(--ms-danger);}
#${PANEL_ID}.ms-fs-editor-mode{width:96vw!important;max-width:96vw!important;height:90vh!important;max-height:90vh!important;left:50%!important;top:5vh!important;right:auto!important;bottom:auto!important;transform:translateX(-50%)!important;zoom:1!important;}
.ms-fs-editor-overlay{position:absolute;inset:0;background:var(--ms-popup-bg,var(--SmartThemeBlurTintColor,#1a1a2e));z-index:6000;display:flex;flex-direction:column;padding:8px 10px;gap:6px;background-image:var(--ms-panel-bg-image,none)!important;background-size:var(--ms-panel-bg-size,cover)!important;background-position:var(--ms-panel-bg-position,center)!important;background-repeat:var(--ms-panel-bg-repeat,no-repeat)!important;background-attachment:var(--ms-panel-bg-attachment,scroll)!important;}
.ms-fs-editor-overlay .ms-fs-header-bar{display:flex;align-items:center;gap:8px;padding:2px 4px 6px;border-bottom:1px solid var(--SmartThemeBorderColor,#333);flex-shrink:0;}
.ms-fs-editor-overlay .ms-fs-title-text{font-size:13px;font-weight:600;flex:1;color:var(--SmartThemeBodyColor,#ddd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-fs-editor-overlay .ms-fs-content-wrap{flex:1;display:flex;flex-direction:column;min-height:0;position:relative;}
.ms-fs-editor-overlay .ms-fs-textarea{appearance:none!important;-webkit-appearance:none!important;flex:1;min-height:0;resize:none;padding:10px 12px;background-color:var(--ms-themed-input-bg,var(--SmartThemeBlurTintColor,#222))!important;background-image:none!important;border:var(--ms-themed-input-border,1px solid var(--SmartThemeBorderColor,#444))!important;border-top:none!important;border-radius:var(--ms-themed-input-radius,0 0 8px 8px)!important;box-shadow:var(--ms-themed-input-shadow,none)!important;color:var(--ms-themed-input-color,var(--SmartThemeBodyColor,#ccc))!important;font-size:13px;font-family:Consolas,"Courier New",monospace;line-height:1.6;outline:none;width:100%;box-sizing:border-box;}
.ms-fs-editor-overlay.ms-fs-ai-prompt .ms-fs-header-bar{border:0;}
.ms-fs-editor-overlay.ms-fs-ai-prompt .ms-fs-textarea{border:var(--ms-themed-input-border,1px solid var(--SmartThemeBorderColor,#444))!important;border-radius:var(--ms-themed-input-radius,8px)!important;}
.ms-fs-editor-overlay .ms-fs-footer-bar{display:flex;align-items:center;gap:8px;padding:4px 0;flex-shrink:0;}
.ms-fs-editor-overlay .ms-fs-footer-bar .ms-char-count{flex:1;text-align:left;padding:0;}
@media(max-width:768px){#${PANEL_ID}.ms-fs-editor-mode{width:100vw!important;max-width:100vw!important;height:100dvh!important;max-height:100dvh!important;top:0!important;left:0!important;transform:none!important;border-radius:0!important;}}
#${PANEL_ID}.ms-bd-editor-mode{width:96vw!important;max-width:96vw!important;height:90vh!important;max-height:90vh!important;left:50%!important;top:5vh!important;right:auto!important;bottom:auto!important;transform:translateX(-50%)!important;}
#${PANEL_ID}.ms-modal-expand-mode{width:96vw!important;max-width:96vw!important;height:90vh!important;max-height:90vh!important;left:50%!important;top:5vh!important;transform:translateX(-50%)!important;}
#${PANEL_ID}.ms-focus-mode,#${PANEL_ID}.ms-bd-editor-mode,#${PANEL_ID}.ms-modal-expand-mode{zoom:1!important;}
#${PANEL_ID}.ms-bd-editor-mode .ms-modal{width:680px!important;max-width:94vw!important;max-height:84vh!important;display:flex!important;flex-direction:column!important;}
#${PANEL_ID}.ms-bd-editor-mode .ms-modal-body{flex:1 1 auto!important;min-height:0!important;overflow-y:auto!important;}
#${PANEL_ID}.ms-bd-editor-mode .ms-modal-textarea{min-height:200px!important;height:30vh!important;max-height:45vh!important;resize:vertical!important;overflow-y:auto!important;scrollbar-width:none;-ms-overflow-style:none;}
#${PANEL_ID}.ms-bd-editor-mode .ms-modal-textarea::-webkit-scrollbar{width:0;display:none;}
#${PANEL_ID}.ms-focus-mode{width:96vw!important;max-width:96vw!important;height:90vh!important;max-height:90vh!important;left:50%!important;top:5vh!important;transform:translateX(-50%)!important;}
#${PANEL_ID}.ms-focus-mode .ms-header .ms-count{display:none;}
#${PANEL_ID}.ms-focus-mode .ms-body{overflow:hidden!important;padding:0!important;min-height:0!important;display:flex!important;flex-direction:column!important;}
#${PANEL_ID}.ms-focus-mode .ms-form-edit{padding:6px 10px!important;flex:1!important;overflow:hidden!important;display:flex!important;flex-direction:column!important;min-height:0!important;gap:6px!important;}
#${PANEL_ID}.ms-focus-mode .ms-edit-fields>.ms-field:not(.ms-content-field){display:none!important;}
#${PANEL_ID}.ms-focus-mode .ms-edit-fields>.ms-form-row{display:none!important;}
#${PANEL_ID}.ms-focus-mode .ms-edit-fields{overflow:hidden;}
#${PANEL_ID}.ms-focus-mode .ms-content-field{flex:1!important;display:flex!important;flex-direction:column!important;min-height:0!important;overflow:hidden!important;}
#${PANEL_ID}.ms-focus-mode .ms-content-field>label{display:none!important;}
#${PANEL_ID}.ms-focus-mode .ms-form-edit textarea{flex:1!important;min-height:0!important;max-height:none!important;resize:none!important;}
#${PANEL_ID}.ms-focus-mode #ms-edit-preview-pane{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;}
#${PANEL_ID}.ms-focus-mode .ms-form-edit .ms-char-count{flex-shrink:0;}
#${PANEL_ID}.ms-focus-mode .ms-form-edit .ms-form-btns{flex-shrink:0;}
#${PANEL_ID}.ms-focus-mode #ms-footer{display:none!important;}
#${PANEL_ID}.ms-focus-mode #ms-filter-panel{display:none!important;}
#${PANEL_ID}.ms-focus-mode #ms-toolbar .ms-form-title{display:none;}
#${PANEL_ID}.ms-collapsed.ms-focus-mode{width:440px!important;max-width:92vw!important;height:auto!important;max-height:none!important;}
#${PANEL_ID}.ms-collapsed.ms-focus-mode .ms-body,#${PANEL_ID}.ms-collapsed.ms-focus-mode .ms-toolbar,#${PANEL_ID}.ms-collapsed.ms-focus-mode .ms-footer,#${PANEL_ID}.ms-collapsed.ms-focus-mode .ms-filter-panel{display:none!important;}
/* 用正文和页脚之间的零高度锚点定位，页脚换行时按钮自动跟随。 */
.ms-scroll-dock{position:relative;flex:0 0 0;height:0;z-index:100;pointer-events:none;}
.ms-scroll-dock>button{position:absolute;bottom:8px;right:10px;box-sizing:border-box;width:32px;height:32px;padding:0;border-radius:50%;background:var(--SmartThemeBlurTintColor,#2a2a3a);border:1px solid var(--SmartThemeBorderColor,#444);color:var(--ms-accent,var(--SmartThemeBodyColor,#aaa));cursor:pointer;pointer-events:auto;display:none;align-items:center;justify-content:center;font-size:14px;box-shadow:0 2px 8px rgba(0,0,0,0.3);transition:opacity 0.2s,background 0.15s;-webkit-tap-highlight-color:transparent;}
.ms-scroll-dock>button:hover{background:rgba(255,255,255,0.1);}
.ms-scroll-dock>button.visible{display:flex;}
#ms-scroll-top:has(+#ms-scroll-bottom.visible){bottom:46px;}
/* 悬浮窗保持原来的按钮位置。 */
#${PANEL_ID}:not(.ms-panel-fullscreen)>.ms-scroll-dock{position:absolute;inset:auto 0 36px;}
#${PANEL_ID}:not(.ms-panel-fullscreen) #ms-scroll-top{bottom:46px;}
.ms-sub-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--ms-accent);margin-left:3px;vertical-align:middle;animation:ms-sub-pulse 2s ease-in-out infinite;}
@keyframes ms-sub-pulse{0%,100%{opacity:1;}50%{opacity:0.3;}}
#${PANEL_ID}.ms-collapsed .ms-scroll-dock{display:none;}
@media(max-width:768px){
  #${PANEL_ID}{width:92vw!important;left:50%!important;transform:translateX(-50%)!important;}
  .ms-modal-overlay .ms-modal{min-width:0!important;max-width:94%!important;}
  .ms-batch-bar .ms-batch-btn .ms-btn-label{display:none!important;}
  .ms-batch-bar .ms-batch-count{font-size:11px;}
  .ms-batch-bar{gap:3px;}
  .ms-batch-btn{padding:4px 8px;font-size:10px;}
  .ms-footer-btns{gap:5px;}.ms-footer-btns a{font-size:0!important;}.ms-footer-btns a i{font-size:12px!important;}
  #${PANEL_ID}.ms-focus-mode,
  #${PANEL_ID}.ms-bd-editor-mode,
  #${PANEL_ID}.ms-modal-expand-mode{width:100vw!important;max-width:100vw!important;height:100dvh!important;max-height:100dvh!important;top:0!important;left:0!important;right:auto!important;bottom:auto!important;transform:none!important;border-radius:0!important;}
}
@media(max-width:500px){.ms-search{flex:1 1 100%;}}
/* 整个面板全屏：编辑、生日和弹窗仍管理自己的内容，但共用全屏外框。 */
#${PANEL_ID}.ms-panel-fullscreen{
  box-sizing:border-box;min-width:0;max-width:none!important;min-height:0;max-height:none!important;
  left:var(--ms-fullscreen-left,0px)!important;top:var(--ms-fullscreen-top,0px)!important;right:auto!important;bottom:auto!important;
  width:var(--ms-fullscreen-width,100vw)!important;height:var(--ms-fullscreen-height,100vh)!important;
  border:0;border-radius:0!important;box-shadow:none;transform:none!important;zoom:1!important;
  overflow:hidden!important;overscroll-behavior:contain;
  padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) calc(env(safe-area-inset-bottom,0px) + 8px) env(safe-area-inset-left,0px);
}
#${PANEL_ID}.ms-panel-fullscreen .ms-header{cursor:default;touch-action:auto;}
#${PANEL_ID}.ms-panel-fullscreen .ms-drag-handle{display:none;}
#${PANEL_ID}.ms-panel-fullscreen .ms-toolbar-actions{min-width:0;max-width:100%;flex-wrap:wrap;justify-content:flex-end;}
#${PANEL_ID}.ms-panel-fullscreen .ms-body{min-height:0;overscroll-behavior:contain;}
/* 浮窗限制长列表的高度；全屏下交给页面或弹窗正文滚动。 */
.ms-page-list{max-height:var(--ms-page-list-limit,200px);overflow-y:auto;}
#${PANEL_ID}.ms-panel-fullscreen #ms-body>:is(.ms-form:only-child:has(>:is(.ms-form-btns,.ms-page-end):last-child),.ms-bi-input){box-sizing:border-box;min-height:100%;}
#${PANEL_ID}.ms-panel-fullscreen #ms-body>.ms-bi-input{display:flex;flex-direction:column;}
#${PANEL_ID}.ms-panel-fullscreen #ms-body>.ms-bi-input>#ms-batch-source-panel{flex:1 0 auto;}
#${PANEL_ID}.ms-panel-fullscreen #ms-batch-source-panel>.ms-field:has(>#ms-batch-paste){flex:1 0 auto;}
#${PANEL_ID}.ms-panel-fullscreen #ms-batch-paste{flex:1;max-height:none;resize:none;}
#${PANEL_ID}.ms-panel-fullscreen #ms-body>.ms-form:only-child>:is(.ms-form-btns,.ms-page-end):last-child{margin-top:auto;flex-shrink:0;flex-wrap:wrap;}
#${PANEL_ID}.ms-panel-fullscreen :is(#ms-body,.ms-modal-body) .ms-page-list{max-height:none;overflow:visible;}
/* 下拉菜单的可用高度随当前面板收缩，不以布局视口估算。 */
#${PANEL_ID}.ms-panel-fullscreen>#ms-dropdown{
  --ms-dropdown-fit-inset:clamp(8px,var(--ms-dropdown-inset),calc(100% - 56px));
  box-sizing:border-box;max-width:calc(100% - 28px);
  min-width:min(var(--ms-dropdown-min-width),calc(100% - 28px))!important;
  max-height:calc(100% - var(--ms-dropdown-fit-inset) - 8px)!important;
  bottom:var(--ms-dropdown-fit-inset)!important;overscroll-behavior:contain;
}
#${PANEL_ID}.ms-panel-fullscreen>#ms-dropdown.ms-dropdown-from-top{top:var(--ms-dropdown-fit-inset)!important;bottom:auto!important;}
/* 窄屏允许现有页脚换行，不把操作裁掉。 */
#${PANEL_ID}.ms-panel-fullscreen #ms-footer>.ms-footer-btns{min-width:0;max-width:100%;flex:0 1 auto;flex-wrap:wrap!important;}
#${PANEL_ID}.ms-panel-fullscreen #ms-footer>.ms-batch-bar{flex-wrap:wrap;}
/* 表单末尾直接放操作按钮时，只在右侧让出滚动按钮的位置，不额外抬高操作区。 */
#${PANEL_ID}.ms-panel-fullscreen #ms-body:has(+.ms-scroll-dock>.visible)>.ms-form:only-child:not(.ms-form-edit)>:is(.ms-form-btns,.ms-page-end):last-child{margin-right:34px;max-width:calc(100% - 34px);}
#${PANEL_ID}:has(#ms-body>.ms-form-edit):is(.ms-panel-fullscreen,.ms-focus-mode,[data-ms-edit-keyboard])>.ms-scroll-dock{display:none;}
#${PANEL_ID}.ms-panel-fullscreen #ms-body>.ms-form>.ms-field:has(>#ms-qpe-content){flex:1 0 auto;}
#${PANEL_ID}.ms-panel-fullscreen #ms-qpe-content{flex:1;max-height:none;resize:none;}
/* 弹窗原本可能用 vh/vw 限制尺寸；全屏时必须以键盘上方的容器为准。 */
#${PANEL_ID}.ms-panel-fullscreen .ms-modal-overlay{padding:inherit;overflow:hidden;overscroll-behavior:contain;}
#${PANEL_ID}.ms-panel-fullscreen .ms-modal{box-sizing:border-box;min-width:0!important;max-width:94%!important;max-height:90%!important;}
#${PANEL_ID}.ms-panel-fullscreen .ms-fs-editor-overlay{inset:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);}
.ms-modal-overlay{position:absolute;inset:0;background:rgba(0,0,0,0.5);z-index:6000;display:flex;align-items:center;justify-content:center;opacity:0;pointer-events:none;transition:opacity 0.18s ease;backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);}
.ms-modal-overlay.visible{opacity:1;pointer-events:auto;}
.ms-modal-overlay[data-ms-dialog-closing]{pointer-events:auto;}
.ms-modal{background:var(--ms-popup-bg,var(--SmartThemeBlurTintColor,#2a2a3a));border:1px solid var(--SmartThemeBorderColor,#444);border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,0.5);min-width:280px;max-width:92%;max-height:86%;display:flex;flex-direction:column;transform:scale(0.94);transition:transform 0.18s ease;overflow:hidden;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);}
.ms-modal-overlay.visible .ms-modal{transform:scale(1);}
#${PANEL_ID}:not(.ms-panel-fullscreen) .ms-fit-panel>.ms-modal{box-sizing:border-box;min-width:min(280px,calc(100% - 24px))!important;max-width:calc(100% - 24px)!important;max-height:calc(100% - 24px)!important;}
#${PANEL_ID} .ms-fit-panel.ms-measuring>.ms-modal{max-height:none!important;}
#${PANEL_ID} .ms-modal,
#${PANEL_ID} .ms-dropdown,
#${PANEL_ID} #ms-char-search-popup,
#${PANEL_ID} #ms-gp-popup,
#${PANEL_ID} #ms-sp-popup{
  background-color:var(--ms-popup-bg,var(--SmartThemeBlurTintColor,#2a2a3a))!important;
  background-image:var(--ms-panel-bg-image,none)!important;
  background-size:var(--ms-panel-bg-size,cover)!important;
  background-position:var(--ms-panel-bg-position,center)!important;
  background-repeat:var(--ms-panel-bg-repeat,no-repeat)!important;
  background-attachment:var(--ms-panel-bg-attachment,scroll)!important;
}
.ms-modal-header{padding:14px 16px 6px;display:flex;align-items:center;gap:10px;flex-shrink:0;}
.ms-modal-icon{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:13px;}
.ms-modal-icon.info{background:rgba(var(--ms-accent-rgb),0.15);color:var(--ms-accent);}
.ms-modal-icon.question{background:rgba(var(--ms-accent-rgb),0.15);color:var(--ms-accent);}
.ms-modal-icon.warning{background:rgba(196,140,40,0.15);color:#c47c20;}
.ms-modal-icon.danger{background:rgba(var(--ms-danger-rgb),0.15);color:var(--ms-danger);}
.ms-modal-icon.success{background:rgba(92,184,92,0.15);color:var(--ms-success);}
.ms-modal:has(>.ms-modal-body>:is(.ms-bi-ai-notes,.ms-ai-preset-list)) .ms-modal-icon{width:auto;background:transparent;}
.ms-modal-title{font-size:14px;font-weight:600;color:var(--SmartThemeBodyColor,#ddd);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ms-modal-body{padding:6px 16px 14px;font-size:13px;color:var(--SmartThemeBodyColor,#ccc);line-height:1.6;overflow-y:auto;flex:1;min-height:0;scrollbar-width:none;-ms-overflow-style:none;}
.ms-modal-body::-webkit-scrollbar{width:0;height:0;display:none;}
.ms-fit-panel>.ms-modal>.ms-modal-body{overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--SmartThemeBodyColor,#ccc) 32%,transparent) transparent;}
.ms-fit-panel>.ms-modal>.ms-modal-body::-webkit-scrollbar{display:block;width:5px;}
.ms-fit-panel>.ms-modal>.ms-modal-body::-webkit-scrollbar-thumb{background:color-mix(in srgb,var(--SmartThemeBodyColor,#ccc) 32%,transparent);border-radius:4px;}
.ms-modal-message{white-space:pre-wrap;word-break:break-word;margin-bottom:6px;}
.ms-modal-input,.ms-modal-textarea{appearance:none!important;-webkit-appearance:none!important;width:100%;padding:7px 10px;background-color:var(--ms-themed-input-bg,var(--SmartThemeBlurTintColor,#222))!important;background-image:none!important;border:var(--ms-themed-input-border,1px solid var(--SmartThemeBorderColor,#444))!important;border-radius:var(--ms-themed-input-radius,6px)!important;box-shadow:var(--ms-themed-input-shadow,none)!important;color:var(--ms-themed-input-color,var(--SmartThemeBodyColor,#ccc))!important;font-size:13px;font-family:inherit;outline:none;margin-top:8px;box-sizing:border-box;}
.ms-modal-textarea{min-height:80px;resize:vertical;line-height:1.5;}
.ms-modal-input:focus,.ms-modal-textarea:focus{border-color:var(--ms-accent);}
.ms-modal-search{appearance:none!important;-webkit-appearance:none!important;width:100%;padding:6px 10px;background-color:var(--ms-themed-input-bg,var(--SmartThemeBlurTintColor,#222))!important;background-image:none!important;border:var(--ms-themed-input-border,1px solid var(--SmartThemeBorderColor,#444))!important;border-radius:var(--ms-themed-input-radius,6px)!important;box-shadow:var(--ms-themed-input-shadow,none)!important;color:var(--ms-themed-input-color,var(--SmartThemeBodyColor,#ccc))!important;font-size:12px;font-family:inherit;outline:none;margin-bottom:8px;box-sizing:border-box;}
.ms-modal-footer{padding:8px 16px 14px;display:flex;justify-content:flex-end;gap:8px;flex-shrink:0;flex-wrap:wrap;}
.ms-modal-btn{padding:6px 16px;border:1px solid var(--SmartThemeBorderColor,#444);background:transparent;color:var(--SmartThemeBodyColor,#ccc);border-radius:6px;cursor:pointer;font-size:13px;font-family:inherit;transition:background 0.15s;min-width:60px;}
.ms-modal-btn:hover{background:rgba(255,255,255,0.06);}
.ms-modal-btn.primary{background:var(--ms-accent);color:#fff;border-color:var(--ms-accent);}
.ms-modal-btn.primary:hover{filter:brightness(1.1);}
.ms-modal-btn.ms-changelog-btn{flex:none;width:auto;min-width:0;padding:4px 12px;line-height:18px;}
.ms-modal-btn.danger{color:#fff;background:var(--ms-danger);border-color:var(--ms-danger);}
.ms-modal-btn.danger:hover{filter:brightness(1.1);}
.ms-modal-list{display:flex;flex-direction:column;gap:2px;margin-top:4px;}
.ms-modal-list-item{display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:6px;cursor:pointer;transition:background 0.12s;border:1px solid transparent;}
.ms-modal-list-item:hover{background:rgba(255,255,255,0.05);border-color:rgba(255,255,255,0.08);}
.ms-modal-list-icon{width:28px;height:28px;border-radius:5px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.06);overflow:hidden;}
.ms-modal-list-icon img{width:100%;height:100%;object-fit:cover;}
.ms-modal-list-info{flex:1;min-width:0;}
.ms-modal-list-name{font-size:13px;color:var(--SmartThemeBodyColor,#ddd);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ms-modal-list-desc{font-size:10px;color:var(--SmartThemeQuoteColor,#888);margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:monospace;}
.ms-lost-card{padding:12px 14px;border-bottom:1px solid rgba(255,255,255,0.04);}
.ms-lost-card:hover{background:rgba(255,255,255,0.02);}
.ms-lost-meta{display:flex;align-items:flex-start;gap:10px;}
.ms-lost-icon{width:38px;height:38px;border-radius:6px;background:rgba(var(--ms-danger-rgb),0.10);color:var(--ms-danger);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:14px;}
.ms-lost-info{flex:1;min-width:0;}
.ms-lost-name{font-size:13px;font-weight:500;color:var(--SmartThemeBodyColor,#ddd);}
.ms-lost-fname{font-size:10px;color:var(--SmartThemeQuoteColor,#666);margin-top:2px;font-family:monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ms-lost-stats{font-size:11px;color:var(--SmartThemeBodyColor,#aaa);margin-top:4px;}
.ms-lost-samples{font-size:11px;color:var(--SmartThemeQuoteColor,#888);margin-top:4px;line-height:1.6;}
.ms-lost-samples>div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ms-lost-badges{margin-top:6px;display:flex;flex-wrap:wrap;gap:4px;}
.ms-lost-badge{font-size:9px;padding:1px 6px;border-radius:3px;}
.ms-lost-actions{display:flex;gap:6px;margin-top:10px;justify-content:flex-end;}
.ms-switch{position:relative;display:inline-block;width:28px;height:14px;flex-shrink:0;vertical-align:middle;}
.ms-switch input{opacity:0;width:0;height:0;position:absolute;}
.ms-switch-slider{position:absolute;cursor:pointer;top:0;left:0;right:0;bottom:0;background:var(--SmartThemeBorderColor,#555);border-radius:14px;transition:0.25s;}
.ms-switch-slider:before{content:"";position:absolute;height:10px;width:10px;left:2px;bottom:2px;background:#fff;border-radius:50%;transition:0.25s;}
.ms-switch input:checked+.ms-switch-slider{background:var(--ms-accent);}
.ms-switch input:checked+.ms-switch-slider:before{transform:translateX(14px);}
#${PANEL_ID} .ms-form div[style*="font-size:13px"] .ms-switch{order:2;margin-left:auto;}
#${PANEL_ID} .ms-form div[style*="font-size:13px"]>span{order:1;}
.ms-filter-mode-btn{padding:1px 8px;border:1px solid var(--SmartThemeBorderColor,#444);background:rgba(var(--ms-accent-rgb),0.08);color:var(--ms-accent);border-radius:4px;cursor:pointer;font-size:10px;font-family:inherit;transition:all 0.15s;line-height:1.4;}
.ms-filter-mode-btn:hover{background:rgba(var(--ms-accent-rgb),0.18);border-color:var(--ms-accent);}
.ms-inject-indicator{display:none;align-items:center;gap:4px;font-size:11px;color:var(--ms-accent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px;flex-shrink:1;min-width:0;}
.ms-inject-indicator.visible{display:inline-flex;cursor:pointer;}
.ms-inject-indicator i{font-size:10px;flex-shrink:0;}
#${PANEL_ID}.ms-collapsed .ms-inject-indicator{max-width:140px;}
.ms-send-btn.ms-inject-active{background:rgba(var(--ms-accent-rgb),0.18)!important;border-color:var(--ms-accent)!important;color:var(--ms-accent)!important;box-shadow:inset 0 0 0 1px rgba(var(--ms-accent-rgb),0.3);}
.ms-rpool-group{border-bottom:1px solid rgba(255,255,255,0.04);}
.ms-rpool-group-header{display:flex;align-items:center;gap:8px;padding:8px 14px;cursor:pointer;transition:background 0.12s;}
.ms-rpool-group-header:hover{background:rgba(255,255,255,0.03);}
.ms-rpool-group-body{padding:4px 8px 8px 18px;border-left:2px solid rgba(var(--ms-accent-rgb),0.15);margin-left:18px;}
.ms-rpool-item{display:flex;align-items:center;gap:6px;padding:3px 0;font-size:12px;cursor:pointer;}
.ms-rpool-item.disabled{opacity:0.35;pointer-events:none;}
.ms-rpool-series-label{display:flex;align-items:center;gap:5px;padding:5px 0 2px;font-size:12px;font-weight:500;cursor:pointer;user-select:none;}
.ms-rpool-series-items{padding-left:12px;}
.ms-rpool-excluded{opacity:0.4;text-decoration:line-through;}
.ms-inject-settings-row{display:flex;gap:8px;padding:6px 14px;align-items:center;flex-wrap:wrap;}
.ms-inject-radio{display:flex;align-items:center;gap:5px;padding:6px 12px;border:1px solid var(--SmartThemeBorderColor,#444);border-radius:8px;cursor:pointer;font-size:12px;color:var(--SmartThemeBodyColor,#ccc);transition:all 0.15s;}
.ms-inject-radio:hover{border-color:var(--SmartThemeQuoteColor,#666);}
.ms-inject-radio.active{background:rgba(var(--ms-accent-rgb),0.12);border-color:var(--ms-accent);color:var(--ms-accent);}
.ms-inject-radio input[type="radio"]{display:none;}
.ms-macro-info{padding:10px 14px;margin:6px 14px;background:rgba(var(--ms-accent-rgb),0.04);border:1px solid rgba(var(--ms-accent-rgb),0.12);border-radius:8px;font-size:11px;line-height:2;}
.ms-macro-info-title{font-weight:600;color:var(--SmartThemeBodyColor,#ddd);margin-bottom:2px;font-size:12px;}
.ms-macro-info code{background:rgba(var(--ms-accent-rgb),0.12);color:var(--ms-accent);padding:2px 7px;border-radius:4px;font-size:11px;font-family:Consolas,"Courier New",monospace;border:1px solid rgba(var(--ms-accent-rgb),0.2);letter-spacing:0.3px;}
.ms-macro-info .ms-macro-desc{color:var(--SmartThemeQuoteColor,#999);margin-left:6px;}
#ms-float-ball{position:fixed;z-index:9997;width:38px;height:38px;border-radius:13px;right:16px;bottom:110px;display:none;align-items:center;justify-content:center;cursor:pointer;background:var(--SmartThemeBlurTintColor,#2a2a3a);border:1px solid var(--SmartThemeBorderColor,#444);box-shadow:0 2px 10px rgba(0,0,0,0.35);color:var(--SmartThemeFavColor,#c9957a);font-size:17px;touch-action:none;user-select:none;-webkit-tap-highlight-color:transparent;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);transition:transform 0.12s;}
#ms-float-ball.visible{display:flex;}
#ms-float-ball:active{transform:scale(0.92);}
#ms-float-ball .ms-ball-badge{display:none;position:absolute;top:2px;right:2px;min-width:16px;height:16px;border-radius:5px;background:var(--SmartThemeFavColor,#c9957a);color:#fff;font-size:10px;font-weight:700;line-height:16px;text-align:center;padding:0 2px;box-sizing:border-box;}
#ms-float-ball .ms-ball-badge.visible{display:block;}
#ms-float-ball.ms-ball-pinned .ms-ball-badge{background:var(--SmartThemeEmColor,#7ea8a0);}
#ms-float-ball.ms-ball-random .ms-ball-badge{background:var(--SmartThemeQuoteColor,#888);}
.ms-sg-item{padding:6px 0 10px;border-bottom:1px dashed rgba(255,255,255,0.06);}
.ms-sg-item:last-child{border-bottom:none;}
.ms-sg-row{display:flex;align-items:center;gap:6px;margin-bottom:5px;}
.ms-sg-idx{font-size:10px;color:var(--ms-accent);font-weight:600;flex-shrink:0;min-width:24px;text-align:center;}
.ms-sg-dot{width:16px;height:16px;border-radius:5px;flex-shrink:0;cursor:pointer;border:2px solid transparent;box-shadow:0 1px 2px rgba(0,0,0,0.25);}
.ms-sg-dot:hover{border-color:rgba(255,255,255,0.35);}
.ms-sg-input{appearance:none!important;-webkit-appearance:none!important;flex:1;min-width:0;width:100%;box-sizing:border-box;padding:3px 8px;background-color:var(--ms-themed-input-bg,var(--SmartThemeBlurTintColor,#222))!important;background-image:none!important;border:var(--ms-themed-input-border,1px solid var(--SmartThemeBorderColor,#444))!important;border-radius:4px!important;box-shadow:none!important;color:var(--ms-themed-input-color,var(--SmartThemeBodyColor,#ccc))!important;font-size:12px;font-family:inherit;outline:none;}
.ms-sg-icon-btn{cursor:pointer;font-size:11px;padding:4px;border-radius:3px;flex-shrink:0;opacity:0.65;transition:opacity 0.15s;}
.ms-sg-icon-btn:hover{opacity:1;}
.ms-sg-note{margin:0 0 6px 30px;}
.ms-sg-color-wrap .ms-color-inline{padding:2px 0 6px 30px;border-bottom:none;background:transparent;}
.ms-sg-nosub{padding:8px 0 2px 4px;font-size:11px;color:var(--SmartThemeQuoteColor,#888);display:flex;align-items:center;gap:6px;}
.ms-ga-row:hover{background:rgba(255,255,255,0.05)!important;}
.ms-sg-entry{display:flex;align-items:center;padding:8px 14px 8px 20px;cursor:pointer;gap:8px;transition:background 0.12s;border-bottom:1px solid rgba(255,255,255,0.03);}
.ms-sg-entry:hover{background:rgba(255,255,255,0.04);}
.ms-sg-entry-icon{width:26px;height:26px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:12px;flex-shrink:0;}
.ms-sg-entry-info{flex:1;min-width:0;}
.ms-sg-entry-name{font-size:13px;font-weight:500;color:var(--SmartThemeBodyColor,#ddd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-sg-entry-note{font-size:10px;color:var(--SmartThemeQuoteColor,#555);margin-top:2px;font-style:italic;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-sg-entry-cnt{font-size:10px;color:var(--SmartThemeQuoteColor,#777);flex-shrink:0;display:inline-flex;align-items:center;gap:5px;}
.ms-char-folder-bar,.ms-char-folder-row{display:flex;align-items:center;gap:6px;padding:4px 12px 4px 0;border-bottom:1px solid rgba(255,255,255,0.04);}
.ms-char-folder-bar .ms-section-label{padding:0;margin-right:auto;}
.ms-char-folder-path{padding-left:14px;min-height:36px;color:var(--SmartThemeQuoteColor,#999);font-size:12px;}
.ms-char-folder-path .ms-subgroup-parent{min-width:0;min-height:32px;}
.ms-char-folder-path .ms-subgroup-parent:last-child{color:var(--ms-accent);}
.ms-char-folder-path .ms-subgroup-parent span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ms-char-folder-row{padding-block:0;gap:4px;}
.ms-char-folder-row .ms-sg-entry{flex:1;min-width:0;min-height:44px;text-align:left;padding:6px 4px 6px 12px;background:none;color:inherit;font:inherit;border:none;}
.ms-char-folder-row .ms-sg-entry:hover{background:rgba(var(--ms-accent-rgb),0.06);}
.ms-char-folder-row .ms-sg-entry-icon{background:rgba(var(--ms-accent-rgb),0.1);}
.ms-char-folder-row .ms-tbtn,.ms-char-folder-bar .ms-tbtn{min-width:32px;min-height:32px;padding:5px 8px;}
.ms-char-folder-row .ms-tbtn:disabled{opacity:0.3;cursor:default;}
:is(.ms-char-folder-row,.ms-char-folder-bar) button:focus-visible{outline:2px solid var(--ms-accent);outline-offset:-2px;}
.ms-adv-entry{display:flex;align-items:center;gap:10px;padding:10px 14px;cursor:pointer;transition:background 0.12s;border-bottom:1px solid rgba(255,255,255,0.03);}
.ms-adv-entry:hover{background:rgba(255,255,255,0.04);}
.ms-adv-entry-icon{width:30px;height:30px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:13px;flex-shrink:0;background:rgba(var(--ms-accent-rgb),0.12);color:var(--ms-accent);}
.ms-adv-entry-info{flex:1;min-width:0;}
.ms-adv-entry-title{font-size:13px;font-weight:500;color:var(--SmartThemeBodyColor,#ddd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-adv-entry-desc{font-size:10px;color:var(--SmartThemeQuoteColor,#888);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-adv-entry-chevron{color:var(--SmartThemeQuoteColor,#555);font-size:11px;flex-shrink:0;}
.ms-adv-switch-wrap{flex-shrink:0;display:flex;align-items:center;}
.ms-adv-switch-wrap .ms-switch input:focus-visible+.ms-switch-slider{outline:2px solid var(--ms-accent);outline-offset:2px;}
.ms-set-head{padding:16px 14px 5px;}
.ms-set-head-title{font-size:11px;font-weight:600;color:var(--ms-accent);letter-spacing:0.06em;text-transform:none;}
.ms-set-head-desc{font-size:10.5px;color:var(--SmartThemeQuoteColor,#888);line-height:1.6;margin-top:3px;overflow-wrap:break-word;}
.ms-set-row{display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid rgba(255,255,255,0.04);cursor:pointer;transition:background 0.12s;}
.ms-set-row:hover{background:rgba(255,255,255,0.04);}
.ms-set-row.static,.ms-set-row.static:hover{cursor:default;background:transparent;}
.ms-set-ico{width:28px;height:28px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:12px;flex-shrink:0;background:rgba(var(--ms-accent-rgb),0.12);color:var(--ms-accent);}
.ms-set-row.danger .ms-set-ico{background:rgba(var(--ms-danger-rgb),0.12);color:var(--ms-danger);}
.ms-set-row.danger .ms-set-title{color:var(--ms-danger);}
.ms-set-main{flex:1;min-width:0;}
.ms-set-title{font-size:13px;color:var(--SmartThemeBodyColor,#ddd);line-height:1.45;overflow-wrap:break-word;}
.ms-set-desc{font-size:10.5px;color:var(--SmartThemeQuoteColor,#888);line-height:1.55;margin-top:2px;overflow-wrap:break-word;}
.ms-set-value{font-size:11px;color:var(--SmartThemeQuoteColor,#999);flex-shrink:0;max-width:42%;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-set-chev{font-size:11px;color:var(--SmartThemeQuoteColor,#555);flex-shrink:0;}
.ms-set-field{padding:8px 14px 12px;}
.ms-set-field .ms-form-row{margin:0;}
.ms-ui-size-fields>.ms-field{flex:1 1 88px;min-width:0;}
.ms-set-note{padding:0 14px 12px;font-size:10.5px;color:var(--SmartThemeQuoteColor,#888);line-height:1.6;overflow-wrap:break-word;}
.ms-set-seg{display:flex;gap:6px;padding:6px 14px 12px;flex-wrap:wrap;}
.ms-set-segbtn{flex:1 1 120px;min-width:0;padding:8px 10px;border:1px solid var(--SmartThemeBorderColor,#444);border-radius:8px;background:transparent;color:var(--SmartThemeBodyColor,#bbb);font-size:12px;font-family:inherit;cursor:pointer;text-align:center;transition:background 0.15s,color 0.15s,border-color 0.15s;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-set-segbtn:hover{background:rgba(255,255,255,0.05);}
.ms-set-segbtn.active{background:rgba(var(--ms-accent-rgb),0.14);border-color:var(--ms-accent);color:var(--ms-accent);}
.ms-set-segbtn i{margin-right:4px;font-size:10px;}
.ms-row-nowrap{flex-wrap:nowrap;}
.ms-row-nowrap>.ms-field{min-width:0;}
.ms-row-nowrap>.ms-field>select,.ms-row-nowrap>.ms-field>input{min-width:0;text-overflow:ellipsis;}
#${PANEL_ID} input#ms-edit-group,#${PANEL_ID} input#ms-edit-series{display:none!important;}
#${PANEL_ID} .ms-gp-trigger{display:flex!important;align-items:center;gap:7px;width:100%;min-width:0;height:33px;padding:0 9px;box-sizing:border-box;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;appearance:none!important;-webkit-appearance:none!important;background-color:var(--ms-themed-input-bg,var(--SmartThemeBlurTintColor,#222))!important;background-image:none!important;border:var(--ms-themed-input-border,1px solid var(--SmartThemeBorderColor,#444))!important;border-radius:var(--ms-themed-input-radius,8px)!important;box-shadow:var(--ms-themed-input-shadow,none)!important;color:var(--ms-themed-input-color,var(--SmartThemeBodyColor,#ccc))!important;font-size:13px;font-family:inherit;line-height:1.2;text-align:left;transition:border-color 0.15s;}
#${PANEL_ID} .ms-gp-trigger:hover{border-color:var(--SmartThemeQuoteColor,#777)!important;}
#${PANEL_ID} .ms-gp-trigger:is(.open,:focus-visible){border-color:var(--ms-accent)!important;}
.ms-gp-trig-dot{width:9px;height:9px;border-radius:50%;flex-shrink:0;box-shadow:0 0 0 2px rgba(255,255,255,0.07);}
.ms-gp-trig-dot.none{background:transparent;box-shadow:0 0 0 1.5px var(--SmartThemeQuoteColor,#777);}
.ms-gp-trig-main{flex:1;min-width:0;display:flex;align-items:center;gap:5px;overflow:hidden;}
.ms-gp-trig-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-gp-trig-sub{display:inline-flex;align-items:center;gap:3px;flex-shrink:1;min-width:0;max-width:52%;font-size:10.5px;padding:1px 6px;border-radius:9px;background:rgba(var(--ms-accent-rgb),0.15);color:var(--ms-accent);}
.ms-gp-trig-sub>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-gp-trig-sub>i{font-size:9px;flex-shrink:0;}
.ms-gp-trig-chev{flex-shrink:0;font-size:9px;opacity:0.5;transition:transform 0.18s,opacity 0.18s;}
#${PANEL_ID} .ms-gp-trigger.open .ms-gp-trig-chev{transform:rotate(180deg);opacity:1;color:var(--ms-accent);}
#ms-gp-popup,#ms-sp-popup{position:absolute;z-index:5006;width:296px;max-width:calc(100% - 16px);display:flex;flex-direction:column;border:1px solid var(--SmartThemeBorderColor,#444);border-radius:10px;box-shadow:0 8px 26px rgba(0,0,0,0.45);overflow:hidden;opacity:0;transform:translateY(-4px);transition:opacity 0.16s ease,transform 0.16s ease;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);}
#ms-gp-popup.visible,#ms-sp-popup.visible{opacity:1;transform:none;}
.ms-gp-head{display:flex;align-items:center;gap:6px;padding:9px 10px 7px;flex-shrink:0;border-bottom:1px solid rgba(255,255,255,0.06);}
.ms-gp-head-t{font-size:12px;font-weight:600;color:var(--SmartThemeBodyColor,#ddd);display:flex;align-items:center;gap:5px;flex:1;min-width:0;}
.ms-gp-head-t>i{color:var(--ms-accent);font-size:11px;}
.ms-gp-head-n{font-size:10px;color:var(--SmartThemeQuoteColor,#888);flex-shrink:0;}
#${PANEL_ID} .ms-gp-x{width:20px;height:20px;flex-shrink:0;border:none!important;background:transparent!important;color:var(--SmartThemeQuoteColor,#888)!important;cursor:pointer;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:11px;padding:0!important;box-shadow:none!important;}
#${PANEL_ID} .ms-gp-x:hover{background:rgba(255,255,255,0.08)!important;color:var(--ms-danger)!important;}
.ms-gp-searchwrap{padding:7px 8px 4px;flex-shrink:0;}
#${PANEL_ID} input.ms-gp-search{appearance:none!important;-webkit-appearance:none!important;width:100%;height:29px;padding:0 9px;box-sizing:border-box;background-color:var(--ms-themed-input-bg,var(--SmartThemeBlurTintColor,#222))!important;background-image:none!important;border:var(--ms-themed-input-border,1px solid var(--SmartThemeBorderColor,#444))!important;border-radius:var(--ms-themed-input-radius,6px)!important;box-shadow:var(--ms-themed-input-shadow,none)!important;color:var(--ms-themed-input-color,var(--SmartThemeBodyColor,#ccc))!important;font-size:12px;font-family:inherit;outline:none;margin:0!important;}
#${PANEL_ID} input.ms-gp-search:focus{border-color:var(--ms-accent)!important;}
.ms-gp-list{overflow-y:auto;overflow-x:hidden;max-height:min(302px,42vh);padding:2px 6px 6px;scrollbar-width:thin;}
.ms-gp-list::-webkit-scrollbar{width:4px;}
.ms-gp-list::-webkit-scrollbar-thumb{background:var(--SmartThemeBorderColor,#444);border-radius:4px;}
.ms-gp-row{display:flex;align-items:center;gap:8px;padding:6px 7px;border-radius:7px;cursor:pointer;border:1px solid transparent;transition:background 0.12s;}
.ms-gp-row:hover{background:rgba(255,255,255,0.06);}
.ms-gp-row.sel{background:rgba(var(--ms-accent-rgb),0.14);border-color:rgba(var(--ms-accent-rgb),0.32);}
.ms-gp-ico{width:26px;height:26px;border-radius:6px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:11px;background:rgba(255,255,255,0.06);color:var(--SmartThemeQuoteColor,#999);}
.ms-gp-info{flex:1;min-width:0;}
.ms-gp-name{font-size:12.5px;color:var(--SmartThemeBodyColor,#ddd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-gp-row.sel .ms-gp-name{color:var(--ms-accent);font-weight:600;}
.ms-gp-meta{display:flex;align-items:center;gap:6px;margin-top:2px;font-size:9.5px;color:var(--SmartThemeQuoteColor,#888);white-space:nowrap;overflow:hidden;}
.ms-gp-meta>span{display:inline-flex;align-items:center;gap:3px;flex-shrink:0;}
.ms-gp-meta i{font-size:8.5px;opacity:0.8;}
.ms-gp-meta .ms-gp-m-fold{color:var(--ms-accent);opacity:0.9;}
.ms-gp-ipbadge{flex-shrink:0;font-size:9px;padding:0px 5px;border-radius:8px;background:rgba(var(--ms-accent-rgb),0.12);color:var(--ms-accent);}
.ms-gp-check{flex-shrink:0;font-size:11px;color:var(--ms-accent);}
#${PANEL_ID} .ms-gp-exp{width:24px;height:24px;flex-shrink:0;border:none!important;background:transparent!important;color:var(--SmartThemeQuoteColor,#888)!important;cursor:pointer;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:12px;padding:0!important;box-shadow:none!important;transition:transform 0.18s,background 0.12s,color 0.12s;}
#${PANEL_ID} .ms-gp-exp:hover{background:rgba(255,255,255,0.09)!important;color:var(--ms-accent)!important;}
#${PANEL_ID} .ms-gp-exp.open{transform:rotate(90deg);color:var(--ms-accent)!important;}
.ms-gp-subs{display:flex;flex-direction:column;gap:2px;margin:2px 0 4px 17px;padding-left:9px;border-left:1px dashed rgba(var(--ms-accent-rgb),0.28);}
.ms-gp-srow{display:flex;align-items:center;gap:6px;padding:5px 7px;border-radius:6px;cursor:pointer;border:1px solid transparent;transition:background 0.12s;}
.ms-gp-srow:hover{background:rgba(255,255,255,0.055);}
.ms-gp-srow.sel{background:rgba(var(--ms-accent-rgb),0.13);border-color:rgba(var(--ms-accent-rgb),0.3);}
.ms-gp-srow>i.ms-gp-sico{font-size:10px;flex-shrink:0;color:var(--ms-accent);opacity:0.85;}
.ms-gp-srow.none>i.ms-gp-sico{color:var(--SmartThemeQuoteColor,#888);}
.ms-gp-sname{flex:1;min-width:0;font-size:11.5px;color:var(--SmartThemeBodyColor,#ccc);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-gp-srow.sel .ms-gp-sname{color:var(--ms-accent);font-weight:600;}
.ms-gp-scnt{flex-shrink:0;font-size:9.5px;color:var(--SmartThemeQuoteColor,#888);}
.ms-gp-sacts{display:flex;gap:1px;flex-shrink:0;}
#${PANEL_ID} .ms-gp-sbtn{width:20px;height:20px;border:none!important;background:transparent!important;color:var(--SmartThemeQuoteColor,#888)!important;cursor:pointer;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:9px;padding:0!important;box-shadow:none!important;opacity:0.75;}
#${PANEL_ID} .ms-gp-sbtn:hover{background:rgba(255,255,255,0.1)!important;color:var(--ms-accent)!important;opacity:1;}
#${PANEL_ID} .ms-gp-sbtn.del:hover{color:var(--ms-danger)!important;}
#${PANEL_ID} .ms-gp-addfold{display:flex;align-items:center;gap:5px;width:100%;padding:4px 7px;margin-top:1px;border:1px dashed rgba(var(--ms-accent-rgb),0.35)!important;background:transparent!important;color:var(--ms-accent)!important;border-radius:6px;cursor:pointer;font-size:10.5px;font-family:inherit;box-shadow:none!important;transition:background 0.12s;}
#${PANEL_ID} .ms-gp-addfold:hover{background:rgba(var(--ms-accent-rgb),0.1)!important;}
.ms-gp-empty{padding:18px 10px;text-align:center;font-size:11px;color:var(--SmartThemeQuoteColor,#777);}
.ms-gp-empty i{display:block;font-size:18px;opacity:0.35;margin-bottom:6px;}
.ms-gp-foot{padding:6px;flex-shrink:0;border-top:1px solid rgba(255,255,255,0.06);}
#${PANEL_ID} .ms-gp-newgroup{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;height:30px;border:1px solid var(--ms-accent)!important;background:rgba(var(--ms-accent-rgb),0.12)!important;color:var(--ms-accent)!important;border-radius:7px;cursor:pointer;font-size:12px;font-family:inherit;box-shadow:none!important;transition:background 0.12s;}
#${PANEL_ID} .ms-gp-newgroup:hover{background:rgba(var(--ms-accent-rgb),0.22)!important;}
.ms-page-minh{min-height:52vh;}
#${PANEL_ID}.ms-panel-fullscreen .ms-page-minh{min-height:0;}
#${PANEL_ID} .ms-search,#${PANEL_ID} .ms-field input,#${PANEL_ID} .ms-field select,#${PANEL_ID} .ms-field textarea,#${PANEL_ID} .ms-modal-input,#${PANEL_ID} .ms-modal-textarea,#${PANEL_ID} .ms-modal-search,#${PANEL_ID} .ms-find-input,#${PANEL_ID} .ms-fs-editor-overlay .ms-fs-textarea,#${PANEL_ID} .ms-sg-input,#${PANEL_ID} .ms-gp-trigger,#${PANEL_ID} input.ms-gp-search,#${PANEL_ID} textarea{background-image:var(--ms-themed-input-image,none)!important;background-size:var(--ms-themed-input-bg-size,auto)!important;background-repeat:var(--ms-themed-input-bg-repeat,no-repeat)!important;background-position:var(--ms-themed-input-bg-position,center)!important;}
`;
}
