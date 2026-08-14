export const CSS = `
/* dsh-plugin-skill-panel */
.dshsp-page{box-sizing:border-box;width:100%;max-width:1080px;margin:0 auto;padding:28px 30px 48px;color:var(--dsw-alias-label-primary,#ddd);font-size:13px}
.dshsp-page.is-settings{padding:4px 0 24px;max-width:none}
.dshsp-head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:22px}
.dshsp-title{margin:0;font-size:22px;line-height:1.25;font-weight:650;letter-spacing:-.01em}
.dshsp-subtitle{margin:6px 0 0;color:var(--dsw-alias-label-secondary,#888);font-size:12px;line-height:1.5}
.dshsp-summary{flex:none;color:var(--dsw-alias-label-secondary,#888);font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
.dshsp-group{margin-top:24px}
.dshsp-group:first-of-type{margin-top:0}
.dshsp-group-head{display:flex;align-items:baseline;gap:8px;margin-bottom:9px}
.dshsp-group-title{font-size:13px;font-weight:650}
.dshsp-count{font-size:11px;color:var(--dsw-alias-label-secondary,#888);font-variant-numeric:tabular-nums}
.dshsp-list{border:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.28));border-radius:10px;overflow:hidden;background:var(--dsw-alias-bg-layer-1,transparent)}
.dshsp-item{border-top:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.22))}
.dshsp-item:first-child{border-top:none}
.dshsp-row{-webkit-appearance:none;appearance:none;display:grid;grid-template-columns:minmax(150px,220px) minmax(260px,1fr) minmax(98px,130px) 88px;gap:14px;align-items:start;box-sizing:border-box;width:100%;padding:11px 13px;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.dshsp-row:hover{background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.08))}
.dshsp-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#7c5cff);outline-offset:-2px}
.dshsp-name{font-weight:600;line-height:1.45;overflow-wrap:anywhere}
.dshsp-provider{display:block;margin-top:3px;color:var(--dsw-alias-label-secondary,#888);font-size:10px;font-weight:400;overflow-wrap:anywhere}
.dshsp-description{line-height:1.5;min-width:0}
.dshsp-when{display:block;margin-top:3px;color:var(--dsw-alias-label-secondary,#888);font-size:11px;line-height:1.45}
.dshsp-source{color:var(--dsw-alias-label-secondary,#888);font-size:11px;line-height:1.5;overflow-wrap:anywhere}
.dshsp-status-cell{justify-self:end;display:flex;align-items:center;gap:8px;min-width:0}
.dshsp-status{display:inline-flex;align-items:center;gap:5px;font-size:11px;white-space:nowrap}
.dshsp-status::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;flex:none}
.dshsp-status.is-loaded{color:var(--dsw-alias-state-success-primary,#3fb950)}
.dshsp-status.is-loading{color:var(--dsw-alias-state-warn-primary,#d29922)}
.dshsp-status.is-error,.dshsp-status.is-disabled{color:var(--dsw-alias-state-error-primary,#f85149)}
.dshsp-status.is-available{color:var(--dsw-alias-label-secondary,#888)}
.dshsp-status.is-user-only{color:var(--dsw-alias-brand-primary,#7c5cff)}
.dshsp-chevron{flex:none;color:var(--dsw-alias-label-secondary,#888);font-size:20px;line-height:14px}
.dshsp-empty,.dshsp-message{padding:22px;border:1px dashed var(--dsw-alias-border-l1,rgba(128,128,128,.35));border-radius:10px;color:var(--dsw-alias-label-secondary,#888);font-size:12px;line-height:1.6;text-align:center}
.dshsp-message.is-error{color:var(--dsw-alias-state-error-primary,#f85149);border-color:var(--dsw-alias-state-error-primary,#f85149)}
.dshsp-incomplete{margin:0 0 14px;padding:8px 10px;border-radius:7px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#d29922) 12%,transparent);color:var(--dsw-alias-state-warn-primary,#d29922);font-size:11px}

.dshsp-dialog{box-sizing:border-box;width:min(1100px,calc(100vw - 40px));height:min(760px,calc(100vh - 40px));max-width:none;max-height:none;margin:auto;padding:0;border:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.35));border-radius:14px;overflow:hidden;background:var(--dsw-alias-bg-layer-1,#171717);color:var(--dsw-alias-label-primary,#ddd);box-shadow:0 24px 80px rgba(0,0,0,.38);font-size:13px}
.dshsp-dialog::backdrop{background:rgba(0,0,0,.58);backdrop-filter:blur(2px)}
.dshsp-dialog-shell{display:grid;grid-template-rows:auto auto minmax(0,1fr);height:100%;min-height:0}
.dshsp-dialog-head{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;padding:18px 20px 14px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.2))}
.dshsp-dialog-heading{min-width:0}
.dshsp-dialog-heading h3{margin:0;font-size:19px;line-height:1.35;font-weight:650;overflow-wrap:anywhere}
.dshsp-dialog-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px 13px;margin-top:5px;color:var(--dsw-alias-label-secondary,#888);font-size:11px}
.dshsp-dialog-close{-webkit-appearance:none;appearance:none;display:grid;place-items:center;flex:none;width:30px;height:30px;padding:0;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary,#888);font:22px/1 sans-serif;cursor:pointer}
.dshsp-dialog-close:hover{background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.12));color:var(--dsw-alias-label-primary,#ddd)}
.dshsp-dialog-close:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#7c5cff);outline-offset:1px}
.dshsp-dialog-summary{max-height:116px;overflow:auto;padding:12px 20px;color:var(--dsw-alias-label-primary,#ddd);font-size:12px;line-height:1.55}
.dshsp-dialog-when{margin-top:5px;color:var(--dsw-alias-label-secondary,#888);font-size:11px}
.dshsp-dialog-message{align-self:start;margin:24px;padding:24px;border:1px dashed var(--dsw-alias-border-l1,rgba(128,128,128,.35));border-radius:9px;color:var(--dsw-alias-label-secondary,#888);text-align:center}
.dshsp-dialog-message.is-error{color:var(--dsw-alias-state-error-primary,#f85149);border-color:var(--dsw-alias-state-error-primary,#f85149)}
.dshsp-browser{display:grid;grid-template-columns:minmax(210px,280px) minmax(0,1fr);min-height:0;border-top:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.2))}
.dshsp-tree-pane{min-width:0;overflow:auto;border-right:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.2));background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.04))}
.dshsp-pane-head{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:39px;box-sizing:border-box;padding:9px 12px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.18));color:var(--dsw-alias-label-secondary,#888);font-size:11px;font-weight:600}
.dshsp-pane-note{flex:none;font-weight:400;font-variant-numeric:tabular-nums}
.dshsp-directory-note{margin:9px 10px 4px;padding:7px 8px;border-radius:6px;background:var(--dsw-alias-bg-layer-1,rgba(128,128,128,.08));color:var(--dsw-alias-label-secondary,#888);font-size:10px;line-height:1.45}
.dshsp-tree,.dshsp-tree ul{list-style:none;margin:0;padding:4px 0}
.dshsp-tree ul{padding:2px 0 2px 14px}
.dshsp-tree-item{min-width:0}
.dshsp-tree-item summary{display:flex;align-items:center;gap:5px;min-height:27px;padding:2px 9px;color:var(--dsw-alias-label-primary,#ddd);font-size:11px;line-height:1.35;cursor:pointer;list-style:none;overflow-wrap:anywhere}
.dshsp-tree-item summary::-webkit-details-marker{display:none}
.dshsp-tree-item summary:hover{background:var(--dsw-alias-bg-layer-1,rgba(128,128,128,.08))}
.dshsp-tree-item details:not([open])>.dshsp-tree-empty,.dshsp-tree-item details:not([open])>ul{display:none}
.dshsp-tree-item details:not([open])>summary .dshsp-file-icon{transform:rotate(-90deg)}
.dshsp-tree-empty{padding:4px 12px 6px 29px;color:var(--dsw-alias-label-secondary,#888);font-size:10px}
.dshsp-file-button{-webkit-appearance:none;appearance:none;display:grid;grid-template-columns:16px minmax(0,1fr) auto;align-items:center;gap:5px;box-sizing:border-box;width:100%;min-height:27px;padding:3px 9px;border:0;background:transparent;color:var(--dsw-alias-label-primary,#ddd);font-family:inherit;font-size:11px;line-height:1.35;text-align:left;cursor:pointer}
.dshsp-file-button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-1,rgba(128,128,128,.08))}
.dshsp-file-button.is-selected{background:color-mix(in srgb,var(--dsw-alias-brand-primary,#7c5cff) 15%,transparent);color:var(--dsw-alias-brand-primary,#9a86ff)}
.dshsp-file-button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#7c5cff);outline-offset:-2px}
.dshsp-file-button:disabled{color:var(--dsw-alias-label-secondary,#888);cursor:not-allowed;opacity:.65}
.dshsp-file-icon{display:inline-block;width:16px;flex:none;color:var(--dsw-alias-label-secondary,#888);text-align:center;transition:transform .12s ease}
.dshsp-file-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshsp-file-size{color:var(--dsw-alias-label-secondary,#888);font-size:9px;font-variant-numeric:tabular-nums;white-space:nowrap}
.dshsp-viewer{display:flex;min-width:0;min-height:0;flex-direction:column;background:var(--dsw-alias-bg-layer-1,transparent)}
.dshsp-viewer-head{flex:none}
.dshsp-viewer-path{min-width:0;overflow:hidden;color:var(--dsw-alias-label-primary,#ddd);font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono",monospace;text-overflow:ellipsis;white-space:nowrap}
.dshsp-file-message{flex:none;margin:10px 12px 0;padding:8px 10px;border:1px dashed var(--dsw-alias-border-l1,rgba(128,128,128,.3));border-radius:7px;color:var(--dsw-alias-label-secondary,#888);font-size:10px;line-height:1.45;text-align:center}
.dshsp-file-message.is-error{color:var(--dsw-alias-state-error-primary,#f85149);border-color:var(--dsw-alias-state-error-primary,#f85149)}
.dshsp-file-message.is-warning{color:var(--dsw-alias-state-warn-primary,#d29922);border-color:var(--dsw-alias-state-warn-primary,#d29922)}
.dshsp-file-placeholder{display:grid;place-items:center;flex:1;color:var(--dsw-alias-label-secondary,#888);font-size:11px}
.dshsp-content{box-sizing:border-box;flex:1;width:100%;min-height:0;overflow:auto;margin:0;padding:14px 16px;border:0;background:var(--dsw-alias-bg-layer-1,transparent);color:var(--dsw-alias-label-primary,#ddd);font:11px/1.65 ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono",monospace;white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2}

@media(max-width:760px){.dshsp-page{padding:20px 16px 36px}.dshsp-head{align-items:flex-start;flex-direction:column}.dshsp-row{grid-template-columns:minmax(120px,.7fr) minmax(180px,1.3fr) 86px}.dshsp-source{display:none}.dshsp-dialog{width:calc(100vw - 20px);height:calc(100vh - 20px)}.dshsp-browser{grid-template-columns:minmax(180px,230px) minmax(0,1fr)}}
@media(max-width:560px){.dshsp-row{grid-template-columns:1fr 88px}.dshsp-description{grid-column:1/-1;grid-row:2}.dshsp-status-cell{grid-column:2;grid-row:1}.dshsp-source{display:none}.dshsp-dialog{width:100vw;height:100vh;border:0;border-radius:0}.dshsp-dialog-head{padding:14px 15px 11px}.dshsp-dialog-summary{padding:9px 15px}.dshsp-browser{grid-template-columns:1fr;grid-template-rows:minmax(150px,34%) minmax(0,1fr)}.dshsp-tree-pane{border-right:0;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.2))}}
`
