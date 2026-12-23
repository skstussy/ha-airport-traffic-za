export const styles = `
.wind-plan{display:block;width:min(100%,285px);margin:8px auto;color:var(--ink,#e2f1ff)}
.change-events button.deterioration b{color:var(--amber)}
.trend-trace{color:var(--trace)}
:host([appearance]:not([appearance=midnight])) .trend-trace{color:color-mix(in srgb,var(--trace) 42%,var(--ink))}
.observation{margin-top:8px;line-height:1.55}
.observation b{color:var(--mint)}

:host{display:block;container-type:inline-size;color-scheme:dark;--line:#26384d;--sub:#b0c4d9;--sky:#8acaff;overflow-anchor:none;--mint:#61f2d2;--amber:#ffc67d}
/* HA variables cascade across the shadow boundary, including into open dialogs.
   Midnight retains the original component fallbacks. */
:host([scheme=light]){color-scheme:light}
:host([appearance=ha]){
  --surface:var(--ha-card-background,var(--card-background-color,light-dark(#fff,#191d22)));
  --ink:var(--primary-text-color,light-dark(#172638,#f0f4f8));
  --brand:var(--primary-color,light-dark(#006891,#45bade));
  --accent:var(--accent-color,var(--brand));
  --muted:var(--secondary-text-color,var(--ink));
}
:host([appearance=light]){--surface:#f8fbff;--ink:#102941;--brand:#006b78;--accent:#065a98}
:host([appearance=dark]){--surface:#181b20;--ink:#f3f5fa;--brand:#6edcbb;--accent:#95c5ff}
:host([appearance]:not([appearance=midnight])){
  --raised:color-mix(in srgb,var(--ink) 5%,var(--surface));
  --tint:color-mix(in srgb,var(--brand) 9%,var(--surface));
  --active:color-mix(in srgb,var(--brand) 17%,var(--surface));
  --line:color-mix(in srgb,var(--ink) 24%,var(--surface));
  --sub:color-mix(in srgb,var(--muted,var(--surface)) 25%,var(--ink));
  --mint:color-mix(in srgb,var(--brand) 52%,var(--ink));
  --sky:color-mix(in srgb,var(--accent) 50%,var(--ink));
  --amber:light-dark(#8c4900,#ffd08a);
  --danger:light-dark(#aa291e,#ffada2);
}
:host([appearance]:not([appearance=midnight])) header{background:linear-gradient(110deg,var(--tint),var(--surface))}
:host([appearance=ha]) ha-card{border-radius:var(--ha-card-border-radius,16px);box-shadow:var(--ha-card-box-shadow,none);font-family:var(--primary-font-family,system-ui)}
:host([day-map]) .basemap{filter:invert(.92) hue-rotate(180deg) saturate(.65)}
:host([day-map]) .rings{filter:invert(1) hue-rotate(180deg)}
:host([day-map]) :is(.target,.vector,.trail,.flight-path){filter:drop-shadow(0 0 1px #021428)}
.appearance-fields{grid-column:1/-1;display:grid;gap:7px;padding-bottom:8px;border-bottom:1px solid var(--line)}
.layers .appearance-fields label{display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap}
.appearance-fields select{color:inherit;background:var(--raised,#10283b);padding:6px;border:1px solid var(--line);border-radius:7px;max-width:100%;font:inherit}
.appearance-fields button{color:var(--mint);padding:4px}
*{box-sizing:border-box}
ha-card{display:block;overflow:hidden;border:1px solid var(--line,#30465c);background:var(--surface,#0a1423);color:var(--ink,#eff6ff);font:14px/1.35 system-ui,-apple-system,sans-serif;font-variant-numeric:tabular-nums;border-radius:22px;box-shadow:0 8px 24px #01102a22}
button{appearance:none;font:inherit;color:inherit;border:none;background:none;padding:0;cursor:pointer;text-align:inherit;transition:transform .16s}
button:disabled{cursor:default}
button:focus-visible,a:focus-visible{outline:2px solid var(--mint,#86ffe6);outline-offset:-3px}
button:not(:disabled):hover{background-color:var(--active,#233b51)}
.icon{display:inline-block;flex:none;vertical-align:middle}
small{display:block;color:var(--sub);font-size:12px;font-weight:450}
b,strong{font-weight:650}
.mint{color:var(--mint)!important}
.amber{color:var(--amber)!important}
header,.stats,.stats button,.location,.signal,.details button,nav,.row,.weather,.weather span,.links,a,.range,.maptools,.zoom,.stamp,footer,.modes{display:flex;align-items:center}
header{padding:19px 22px;gap:14px;background:radial-gradient(ellipse at 0 0,#16576588,transparent 70%),var(--surface,#0e1b2d)}
header>.icon{color:var(--mint);padding:5px;border-radius:22%;background:var(--active,#16394b)}
header img{border-radius:22%;flex:none}
.name{position:relative;min-width:0;overflow-wrap:anywhere;border-radius:6px}
.name select{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font:16px system-ui;color:var(--ink,#eff6ff);background:var(--raised,#102338)}
.name select optgroup{color:var(--mint)}
.name select option{color:var(--ink,#eff6ff)}
.name:focus-within{outline:2px solid var(--mint);outline-offset:3px}
.name:hover strong,.location .icon{color:var(--mint)}
.name+.time{margin-left:auto}
.away{background:var(--raised,#112b3b);display:flex;align-items:center;justify-content:space-between;padding:5px 18px;gap:8px;color:var(--sub,#c2d5e8);font-size:12px}
.away button{color:var(--mint);background:var(--active,#153c48);border:1px solid var(--line,#2d686c);border-radius:8px;padding:8px 10px;font-weight:600;flex:none}
.name strong{font-size:clamp(18px,2.5cqw,26px);line-height:1.18;letter-spacing:-.65px;display:block;text-wrap:balance}
.location,.signal,.range,.time>span:last-child{font:600 12px/1.3 ui-monospace,Consolas,monospace;letter-spacing:1px}
.location{color:var(--sub,#bdd6e9);gap:9px;margin-bottom:4px}
.location i{width:3px;height:3px;border-radius:50%;background:var(--sub,#7993ac)}
.flag{width:20px;height:13px;border-radius:2px}
.time{display:grid;justify-items:end;gap:6px;white-space:nowrap}
.watch-list,.display-settings{display:grid;place-items:center;border:1px solid var(--line,#334c65);width:34px;height:34px;flex:none;margin-left:auto;border-radius:10px;color:var(--sub,#a8d7ee)}
.watch,.journey button.watch{display:flex;width:100%;align-items:center;justify-content:center;gap:8px;padding:11px;color:var(--mint);background:var(--tint,#102e39);border-top:1px solid var(--active,#234452);font:600 13px/1.3 system-ui;overflow-wrap:anywhere}
.alerts{box-sizing:border-box;width:min(400px,94vw);max-width:94vw;max-height:90dvh;margin:auto;border:1px solid var(--line,#38516b);border-radius:20px;box-shadow:0 18px 64px #0008;padding:0;background:var(--surface,#0c1a2b);color:var(--ink,#e7f1fc);font:14px/1.5 system-ui;overflow:auto;overscroll-behavior:contain}
.alerts::backdrop{background:#020a15b8;backdrop-filter:blur(4px)}
.alert-top,.device,.event,.threshold:not([hidden]),.alerts .confirm{display:flex;align-items:center;gap:12px}
.alert-top{padding:18px;border-bottom:1px solid var(--line);background:var(--raised,#112439);overflow-wrap:anywhere}
.alert-top strong{font-size:19px;letter-spacing:-.4px}
.alert-top small{font-size:10px;letter-spacing:1.3px;color:var(--sub,#a5c9e7);font-weight:650}
.alert-icon,.alerts .dismiss{display:grid;place-items:center;flex:none;width:40px;height:40px;border-radius:13px}
.alert-icon{background:var(--active,#164347);color:var(--mint)}
.alerts .dismiss{font-size:24px;margin-left:auto;color:var(--sub,#b8cce1)}
.alert-body,.alert-error:not(:empty){padding:16px 20px;overflow-wrap:anywhere}
.alert-error:not(:empty){color:var(--ink,#ffc0b7);padding-top:0}
.alerts p{margin:0 0 12px}
.alerts fieldset{display:grid;gap:3px;border:0;padding:0;min-width:0;margin:16px 0}
.alerts legend,.device{font-weight:650}
.device,.threshold:not([hidden]){justify-content:space-between}
.event{padding:7px 0;cursor:pointer}
.event input{width:19px;height:19px;flex:none;margin:0;accent-color:var(--mint)}
.threshold{margin:2px 0 4px 30px;color:var(--sub,#b6cbe0);font-size:13px}
.alerts select{min-width:0;max-width:65%;padding:9px;border:1px solid var(--line,#39556e);border-radius:9px;background:var(--raised,#14273c);color:inherit;font:inherit}
.alert-meta{color:var(--sub,#99c7e9)}
.alerts .confirm{margin-top:18px;justify-content:center;width:100%;padding:12px;border-radius:11px;background:var(--mint);color:var(--surface,#04222d);font-weight:700}
.alerts button:disabled{opacity:.55}
.watch-item{display:grid;gap:5px;padding:12px 0;border-top:1px solid var(--line)}
.watch-item button{color:var(--danger,#ffb6ad);justify-self:start;padding:8px 0}
.signal{font-size:11px;gap:8px;letter-spacing:1.65px}
.signal i{background:currentColor;width:7px;height:7px;border-radius:50%;box-shadow:0 0 0 4px #4affa21c,0 0 12px #51edc25e}
.time>span:last-child{color:var(--sub,#c2d5e8);letter-spacing:.4px;font-weight:400}
.quota{display:flex;align-items:center;width:100%;gap:10px;padding:9px clamp(12px,3cqw,22px);border-top:1px solid var(--line);background:var(--surface,#0d1a2a);color:var(--sub,#b9cde1);font-size:12px}
.quota strong{white-space:nowrap;color:var(--ink,#e5f4ff)}
.quota small{display:inline;font-size:11px;font-weight:400}
.quota[aria-expanded=true] svg{transform:rotate(180deg)}
.meter{flex:1;height:5px;background:var(--line,#263951);border-radius:5px;overflow:hidden}
.meter i{display:block;height:100%;background:var(--mint);border-radius:inherit}
.amber .meter i{background:var(--amber)}
.budget{display:grid;gap:6px;padding:6px clamp(12px,3cqw,22px) 13px;background:var(--surface,#0d1a2a);color:var(--sub,#b9cde1);font-size:12px;line-height:1.5}
.budget b{color:var(--ink,#e5f4ff)}
.version-notice:not(.stale-session){position:sticky;top:0;z-index:5;border-left:4px solid currentColor}
.version-notice{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:10px 16px;background:var(--raised,#2b2830);color:var(--amber);font-size:13px}
.version-notice button{border:1px solid var(--line,#ac8558);border-radius:9px;font-weight:600;padding:8px 10px}
.stats{display:grid;grid-template-columns:repeat(4,1fr);border-block:1px solid var(--line);background:var(--surface,#101f32)}
.stats button{position:relative;padding:15px 12px 15px clamp(14px,3.3cqw,48px);gap:14px}
.stats button+button:before{content:"";position:absolute;left:0;inset-block:20%;width:1px;background:var(--line,#304156)}
.stats span,.mark,.badge,.empty>span{display:grid;place-items:center;flex:none;border-radius:12px}
.stats button{--accent:var(--mint)}
.stats .ground{--accent:var(--amber)}
.stats .overhead{--accent:var(--sky,#7dc6ff)}
.stats .eta,.stats .delay{--accent:var(--sub,#beaaff)}
.stats span{width:40px;height:40px;color:var(--accent);background:color-mix(in srgb,var(--accent) 10%,transparent)}
.stats small,.details button div small,.extra small{margin:0 0 3px;color:var(--sub,#abbfd4);font-weight:500}
.stats strong{display:block;font-size:clamp(21px,2.65cqw,29px);letter-spacing:-.6px;line-height:1.1}
.stats [aria-pressed=true]{box-shadow:inset 0 -3px var(--accent);background:color-mix(in srgb,var(--accent) 11%,var(--surface,#101f32))}
main{display:grid;grid-template-columns:minmax(0,var(--radar-split,1.65fr)) minmax(334px,1fr);background:var(--surface,#0c192a)}
.chart{align-self:center;min-width:0}
.tracker{padding:14px clamp(11px,3cqw,20px);background:linear-gradient(120deg,var(--tint,#10313e),var(--surface,#0d2034) 62%,var(--surface,#0d1c2e));border-top:1px solid var(--line,#3b626f);overflow-wrap:anywhere}
.track-row,.track-meta{display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px}
.track-row{margin-bottom:7px}
.track-row b{flex:1 1 108px;font-size:16px}
[data-signal]{font-weight:600}
[data-signal]:before{content:"";display:inline-block;width:7px;height:7px;margin-right:6px;background:currentColor;border-radius:50%;vertical-align:1px}
[data-signal].lost{color:var(--danger,#ff9b9b)}
[data-signal].awaiting,[data-refresh]{color:var(--sky)}
.track-row [data-signal]{display:block;font-size:12px}
.track-row button{border:1px solid var(--line,#49657a);border-radius:9px;padding:9px 10px;font-size:12px;font-weight:600}
.track-row button[aria-pressed=true]{color:var(--mint);background:var(--active,#153d44);border-color:var(--line,#398078)}
.track-row button:disabled{opacity:.6}
.track-meta{justify-content:space-between}
.series-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:10px 0}
.series{--trace:var(--mint);min-width:0;padding:9px 11px;border-radius:12px;border:1px solid var(--line,#305064);background:var(--surface,#091929)}
.series.speed{--trace:var(--sky)}
.series b{display:block;color:var(--trace);font-size:clamp(15px,2cqw,18px);margin-top:1px}
.series>svg{display:block;width:100%;height:48px;margin:5px 0;color:var(--trace);overflow:visible;background:repeating-linear-gradient(transparent 0 11px,#28435799 11px 12px)}
.series svg[data-chart]{cursor:crosshair;touch-action:pan-y}
.series svg[data-chart]:focus-visible{outline:2px solid var(--trace);outline-offset:2px}
.series circle.selected{stroke:var(--ink,#fff);stroke-width:1.4}
.series b.significant{color:var(--amber)}
.compact-follow [data-countdown]{color:var(--mint)}
.timeline .report-gap{color:var(--sub,#bbd5eb);font-size:11px}
.series small:last-child{font-size:11px}
@container(max-width:360px){
  .series{padding:8px}
  .track-row button{padding:9px 7px}
  .track-row{column-gap:5px}
}
.scope{scroll-margin-top:64px;position:relative;isolation:isolate;background:radial-gradient(circle,var(--tint,#163449),var(--surface,#07121e));overflow:hidden}
.scope>.empty{aspect-ratio:6/5;min-height:205px}
.map{display:block;width:100%;font-family:ui-monospace,Consolas,monospace}
.map{cursor:grab;touch-action:none;user-select:none}
.map:active{cursor:grabbing}
.maptools [aria-expanded=true],.clear[aria-pressed=true]{background:var(--active,#184446);color:var(--mint)}
.layers{display:grid;grid-template-columns:1fr 1fr;gap:6px 13px;position:absolute;right:9px;top:53px;max-width:calc(100% - 18px);max-height:calc(100% - 60px);overflow:auto;background:var(--surface,#091626f7);border:1px solid var(--line,#435d74);box-shadow:0 6px 16px #00102266;padding:10px;border-radius:12px;z-index:2;font-size:12px}
.layers label,.layers span{display:flex;align-items:center;gap:6px}
.layers label{cursor:pointer;min-height:25px}
.layers input{accent-color:var(--mint);margin:0;width:16px;height:16px}
.layers i{display:block;width:9px;height:9px;border-radius:50%;margin:0 4px}
.layers small{grid-column:span 2}
.layers{width:344px;grid-template-columns:repeat(2,minmax(0,1fr));overflow-wrap:anywhere}
.layers label,.layers span{min-width:0}
.layers input,.layers i{flex:none}
.filters{display:flex;gap:8px;margin:9px 12px 0}
.category{flex:1;min-width:0;color:var(--ink,#dfedfc);background:var(--raised,#14263b);border:1px solid var(--line,#31465c);border-radius:9px;padding:6px 9px;font:600 13px system-ui}
.filters button{color:var(--mint);font-size:12px;padding:0 5px}
:host(:is(:fullscreen,[wide-map])){position:fixed;inset:0;width:100vw;height:100dvh;z-index:9999;background:var(--surface,#061326)}
:host(:is(:fullscreen,[wide-map])) :is(ha-card,main,.chart,.scope,.map){display:block;margin:0;border:0;border-radius:0;max-width:none;width:100%;height:100%}
:host(:is(:fullscreen,[wide-map])) :is(ha-card>:not(main),aside,.chart>:not(.scope),[data-action=expanded]){display:none}
.tracker{min-width:0}
.airframe{color:var(--sub,#c6dbea);margin:-1px 0 9px}
.track-meta strong{font-size:13px;color:var(--mint)}
.instruments{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 16px;margin:8px 0;padding:10px 0;border-block:1px solid var(--line,#365064)}
.instruments b{font-size:15px;letter-spacing:-.2px}
.timing{margin-top:6px}
.timeline{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4px 10px;margin-top:9px}
.timeline button{background:var(--active,#173747);border:1px solid var(--line,#396577);border-radius:8px;padding:7px 10px;color:var(--mint);font-size:12px;font-weight:650;text-align:center}
.timeline button:disabled{color:var(--sub);border-color:transparent;background:none;padding-inline:0}
.timeline input{width:100%;margin:0;height:28px;accent-color:var(--mint);cursor:pointer}
.timeline input:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
.timeline small{grid-column:1/-1;text-align:center}
.timeline small:empty{display:none}
.chart>.timeline{margin:0;padding:10px 16px;background:var(--surface,#0b2030);border-top:1px solid var(--line,#2e5060)}
.chart>.timeline .trail-key{justify-content:center;margin:0}
.trail-key{display:flex;gap:4px 10px;flex-wrap:wrap;margin:7px 0;font-size:11px}
.trail-key span:first-child{color:var(--mint)}
.trail-key span:nth-child(2){color:var(--sky)}
.trail-key span:last-child{color:var(--sub,#bac8de)}
.forecast.replay-mark{color:var(--amber);border-color:var(--line,#a88454)}
.scope-info.compact-follow{width:360px;pointer-events:auto}
.compact-follow .timeline{margin-top:5px}
.compact-follow .timeline button{padding:5px 8px}
[data-projection-end]{color:var(--sky);margin-top:4px}
@container(min-width:756px){
  .following:not(.expanded){grid-template-rows:minmax(min-content,var(--board-height,36vh)) 1fr;align-content:start}
  .following:not(.expanded) .chart{grid-area:1/1/3/2;align-self:start}
  .following:not(.expanded) aside{grid-area:1/2/2/3;min-height:min-content;overflow:clip}
  .following:not(.expanded) .list{min-height:125px}
  .following:not(.expanded) .tracker{grid-area:2/2/3/3;max-height:max(310px,var(--instruments-height,68vh));overflow:auto;align-self:start;scrollbar-width:thin;border-left:1px solid var(--line);padding:13px 15px}
}
@container(max-width:755px){
  main.following{display:flex;flex-direction:column}
  .following .chart{display:contents}
  .following .scope{order:-3}
  .following .chart>.timeline{order:-2}
  .following .tracker{order:-1}
}
main.expanded.following{display:flex;flex-direction:column}
.expanded.following .chart{display:contents}
.expanded.following .scope{order:-3;width:100%;max-width:1100px;margin:auto}
.expanded.following .chart>.timeline{order:-2}
.expanded.following .tracker{order:-1}
@container(min-width:540px){
  .expanded .instruments{grid-template-columns:repeat(4,minmax(0,1fr))}
}
:host(:is(:fullscreen,[wide-map])) main.following{display:block}
:host(:is(:fullscreen,[wide-map])) .following .chart{display:block}
:host(:is(:fullscreen,[wide-map])) .following .scope{max-width:none}
:host(:is(:fullscreen,[wide-map])) .tracker{display:none}
.target{cursor:pointer;outline:0}
.target:focus-visible circle,.target:hover circle{stroke:white;stroke-width:2}
.jet{filter:drop-shadow(0 2px 3px #020916aa)}
.locked .jet{filter:drop-shadow(0 0 6px #40ffda88)}
.historical .jet{filter:none}
.range,.maptools,.zoom,.clear{position:absolute;border-radius:10px;background:var(--surface,#091626f7);border:1px solid var(--line,#435d74);overflow:hidden;box-shadow:0 3px 12px #00102244}
.range{left:14px;top:14px;gap:6px;color:var(--ink,#d7effd);padding:8px 10px;pointer-events:none;letter-spacing:.1px}
.range .icon{color:var(--mint)}
.maptools{right:14px;top:14px}
.maptools [aria-pressed=true]{color:var(--mint)}
.zoom{left:14px;bottom:14px}
.zoom button,.maptools button{width:36px;height:36px;display:grid;place-items:center;font-size:13px;font-weight:600}
.zoom button:disabled{opacity:.4}
.zoom button+button,.maptools button+button{border-left:1px solid var(--line)}
.clear{right:14px;bottom:14px;padding:8px 12px;font-size:13px;color:var(--mint)}
.details{border-top:1px solid var(--line,#31475a);background:linear-gradient(108deg,var(--tint,#10303b),var(--surface,#101f31) 69%)}
.details button{width:100%;padding:16px 18px;gap:12px}
.mark{width:40px;height:40px;background:#64f5d61a;color:var(--mint);border:1px solid #64f5d638}
.identity{flex:1;min-width:0}
.identity strong{font-size:18px;color:var(--mint)}
.identity small{margin-top:3px}
.details button div{min-width:17%}
.details button>svg,.weather span:last-child>svg{color:var(--sub)}
.details [aria-expanded=true]>svg,.weather[aria-expanded=true] span:last-child>svg{transform:rotate(180deg)}
.profile{grid-column:1/-1;border-bottom:1px solid var(--line);padding-bottom:10px}
.profile>b{color:var(--mint);font-size:16px}
.profile small{display:inline-block;margin-left:8px}
.operator,.profile-route{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:7px;overflow-wrap:anywhere}
.extra [data-age]{white-space:nowrap}
.operator .nation{margin:0}
.profile-route em{font-style:normal;color:var(--sub)}
.trend{color:var(--mint)}
.scope-info,.forecast{position:absolute;pointer-events:none;background:var(--surface,#091626f7);border:1px solid var(--line,#435d74);border-radius:10px;font-size:13px;padding:8px 12px}
.scope-info{bottom:12px;left:50%;transform:translateX(-50%);text-align:center;max-width:calc(100% - 310px);overflow-wrap:anywhere}
.scope-info b{color:var(--mint);margin-right:4px}
.scope-info small{margin-top:3px;color:var(--sub,#c4d6e9)}
.forecast{left:14px;top:54px;font-size:11px;padding:4px 6px;color:var(--mint)}
.vector{pointer-events:none}
.stats .pending strong{font-size:clamp(11px,1.5cqw,16px);letter-spacing:0;max-width:9ch}
.details button div:has(.eta-value){max-width:23%}
.filters .uncertain-count{color:var(--amber)}
@container(max-width:590px){
  .profile small{display:block;margin-left:0}
  .scope-info{bottom:57px;width:max-content;max-width:92%;font-size:12px}
  .forecast{left:8px;top:43px;font-size:10px}
}
.extra{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;padding:16px 20px;border-top:1px solid var(--line)}
aside{border-left:1px solid var(--line);display:flex;flex-direction:column;min-height:0;min-width:0}
nav{border-bottom:1px solid var(--line);padding-inline:8px;gap:6px}
nav button{flex:1;white-space:nowrap;font-size:13px;font-weight:600;padding:18px 0 15px;text-align:center;text-transform:capitalize;color:var(--sub);border-bottom:3px solid transparent}
nav button[aria-pressed=true]{color:var(--mint);border-color:var(--mint)}
nav span{display:inline-block;font-size:11px;line-height:18px;min-width:19px;padding:0 4px;background:var(--active,#194043);border-radius:5px;margin-left:5px}
.list{height:0;min-height:180px;flex:1;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line,#3d5a73) transparent}
@container(min-width:756px){
  main:not(.expanded) .list{contain:size;flex:1 1 0px}
}
.row{display:grid;grid-template-columns:32px minmax(0,1.38fr) minmax(0,.78fr) minmax(0,1fr);padding:14px 16px;gap:10px;width:100%;border-bottom:1px solid var(--raised,#203248);font-size:13px}
.badge{width:32px;height:32px;color:var(--sub,#acd2f0);background:var(--raised,#1b3045);border-radius:50%}
:host([scheme=light]) .row .badge[style]{background:#21384e}
:host([scheme=light]) .layers i{outline:1px solid #53657a}
.manual-spot button{width:100%}
.manual-spot small{margin-top:4px}
.verify,.milestone{padding:8px;background:var(--tint,#163449);border-radius:8px}
.badge.amber{background:var(--raised,#3a3129)}
.freshness{font-size:12px;line-height:1.4;color:var(--sub,#b3cfde);text-align:right;padding:0 22px 9px;background:var(--surface,#0e1b2d);margin-top:-9px}
@container(min-width:756px){
  header{padding-bottom:25px}
  .freshness{margin-top:-21px;padding-bottom:5px;background:none}
}
.search{display:flex;align-items:center;gap:9px;margin:9px 12px;padding:0 10px;min-height:36px;border:1px solid var(--line,#31465c);background:var(--surface,#081421);border-radius:9px;color:var(--sub)}
.search:focus-within{border-color:var(--mint);color:var(--mint)}
.search input{min-width:0;flex:1;width:100%;padding:8px 0;border:0;outline:0;background:transparent;color:var(--ink,#eff6ff);font:inherit;font-size:13px}
.search input::placeholder{color:var(--sub,#a4b8cf)}
.search input::-webkit-search-cancel-button{display:none}
.search button{width:30px;text-align:center;font-size:21px}
.history{display:flex;width:100%;align-items:center;gap:10px;padding:13px 15px;border-top:1px dashed var(--line,#40546a);background:var(--surface,#101e30);color:var(--sub,#c7d7e7);font-size:13px}
.history span:first-of-type{flex:1;overflow-wrap:anywhere}
.history span:last-child{text-align:right}
.history small{font-size:11px;margin-top:2px}
@container(max-width:500px){.freshness{padding:4px 14px 8px;font-size:11px}.search input{font-size:16px}.search input::placeholder{font-size:12px}}
.badge.mint,.chosen .badge{background:var(--line,#1e5053);color:var(--mint)}
.row b{font-size:15px;letter-spacing:.1px}
.row small{margin-top:4px;font-size:11.5px}
.row div,.identity,.details b{overflow-wrap:anywhere}
.row div:last-child,.traffic div:nth-child(3){text-align:right}
.row small svg{margin-right:3px}
.row.movement{grid-template-columns:32px minmax(0,1fr) minmax(0,1.15fr) minmax(0,.85fr)}
.row.schedule{grid-template-columns:1fr 1.1fr .9fr}
.modes{flex-wrap:wrap}
.timing-note{padding:10px 15px;background:var(--surface,#0e2034);line-height:1.45}
.journey{border-bottom:1px solid var(--line)}
.journey button{display:grid;width:100%;padding:13px 15px;gap:9px;font-size:13px;text-align:left}
.journey button[aria-expanded=true]{background:var(--tint,#123039);box-shadow:inset 3px 0 var(--mint)}
.carrier-line{display:flex;align-items:center;gap:9px;font-weight:500;color:var(--sub,#bdd1e7)}
.carrier-line b{font-size:15px;color:var(--ink,white)}
.carrier-line span{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.carrier-line .icon:last-child{margin-left:auto}
.journey [aria-expanded=true] .icon:last-child{transform:rotate(180deg)}
.carrier{width:64px;height:25px;background:#fff;object-fit:contain;padding:3px 4px;border-radius:5px}
.route,.journey-times{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px}
.route{font-weight:550;letter-spacing:-.1px;overflow-wrap:anywhere}
.route em,.route span[aria-label]{color:var(--sub);font-size:11px;font-style:normal}
.route span[aria-label]{color:var(--mint);font-size:17px}
.nation{width:17px;height:12px;border-radius:2px;margin-right:5px;vertical-align:-1px}
.journey-times{align-items:end;gap:6px 16px}
.journey small{font-size:11px;line-height:1.5}
.journey-status{margin-left:auto;text-align:right;flex:1;min-width:72px;color:var(--sub,#b2c8df);overflow-wrap:anywhere}
.journey-status b{font-size:12px}
.journey-status.late{color:var(--amber)}
.journey-status.early{color:var(--mint)}
.journey-status.cancel{color:var(--danger,#ffa59c)}
.route-panel{display:grid;grid-template-columns:1fr 1fr;padding:14px 15px;gap:12px;background:var(--raised,#102435);font-size:12px;overflow-wrap:anywhere}
.route-panel b{font-weight:550}
.journey .locate{grid-column:1/-1;display:flex;align-items:center;justify-content:center;background:var(--active,#194548);color:var(--mint);border-radius:8px;padding:9px;font-weight:600}
.journey .locate:hover{background:var(--line,#245e5e)}
@container(max-width:385px){
 .journey button{font-size:12px;padding:12px 10px}
 .route{column-gap:6px}
 .journey-times{column-gap:10px}
 .carrier{width:55px}
}
.chosen{background:linear-gradient(90deg,var(--active,#103c42),var(--raised,#122d3b));box-shadow:inset 3px 0 var(--mint)}
.chosen b{color:var(--mint)}
.stamp,.modes{padding:12px 16px;gap:7px;border-block:1px solid var(--line)}
.modes button{padding:6px 10px;border-radius:7px;font-size:13px}
.modes [aria-pressed=true]{color:var(--mint);background:var(--active,#163745)}
.empty{height:100%;display:grid;align-content:center;justify-items:center;gap:6px;padding:22px;text-align:center}
.empty>span{background:var(--raised,#1a3346);color:var(--sub,#86c7d9);width:50px;height:50px;margin-bottom:6px;border-radius:50%}
.weather{width:100%;border-block:1px solid var(--line);gap:20px;padding:14px 20px;color:var(--sub,#c8daea);background:var(--surface,#101f31);font-size:13px}
.weather span{gap:9px}
.weather svg{color:var(--sky,#8acaf9)}
.weather b{color:var(--ink,#f3f9ff);font-size:14px}
.weather em{font:600 11px system-ui;color:var(--sub,#cadcf6);border-radius:5px;background:var(--active,#223a52);letter-spacing:.5px;padding:3px 6px}
.weather>span:last-child{margin-left:auto;font-size:12px;color:var(--sub,#b1c7db)}
.report{padding:14px clamp(10px,2cqw,20px);overflow-wrap:anywhere;line-height:1.6;font-size:13px}
.report h4{margin:14px 0 5px;color:var(--mint)}
.report code{color:var(--sub,#bbd3ee);background:var(--surface,#091625);border-radius:8px;padding:10px}
.wx-dialog{width:min(560px,94vw)}
.layers select:is([data-density],[data-wind-level]){border:1px solid var(--line,#396577);background:var(--raised,#14293e);color:var(--mint);border-radius:6px;padding:4px}
.outlook{min-width:0;background:linear-gradient(120deg,var(--raised,#11293d),var(--surface,#0c1b2e));border-top:1px solid var(--line,#2c4d60);order:-2}
.outlook-button{display:flex;gap:8px;align-items:center;width:100%;padding:11px 14px;font-size:13px;color:var(--mint);font-weight:650}
.outlook-button small{margin-left:auto;font-size:11px}
.outlook-button[aria-expanded=true] svg:last-child{transform:rotate(180deg)}
.outlook-body{padding:0 12px 12px}
.outlook-body a{display:inline;color:var(--sky);text-decoration:underline}
.outlook-body small{font-size:11px}
.outlook-strip{display:grid;grid-template-columns:repeat(var(--columns,7),minmax(var(--hour-width,91px),1fr));gap:5px;overflow-x:auto;padding:9px 0;scroll-snap-type:x proximity;scrollbar-width:thin;scrollbar-color:var(--line,#407789) var(--surface,#0b1b2a)}
/* Fit whole hours in the mobile and fullscreen strips, including the last page. */
@container(max-width:420px){.outlook-strip{--hour-width:calc((100% - 10px)/3)}}
@container(max-width:306px){.outlook-strip{--hour-width:calc((100% - 5px)/2)}}
.wx-hud .outlook-strip{--hour-width:calc((100% - 10px)/3)}
@container(max-width:350px){.wx-hud .outlook-strip{--hour-width:calc((100% - 5px)/2)}}
.outlook-hour .condition-mark{position:absolute;right:4px;top:6px;width:26px;height:26px}
.outlook-hour .chance-bar{display:block;border-radius:4px;height:3px;background:linear-gradient(to right,var(--sky,#76caff) var(--chance),var(--line,#27455b) var(--chance))}
.outlook-hour{position:relative;scroll-snap-align:start;border:1px solid var(--line,#304d65);border-radius:9px;display:flex;flex-direction:column;gap:4px;padding:8px 6px;background:var(--surface,#101f31);font:11px/1.35 system-ui;color:var(--sub,#c7d8ee);font-variant-numeric:tabular-nums}
.outlook-hour b{color:var(--ink,#e1efff);font-size:13px}
.outlook-hour b small{display:block;font-size:10px}
.outlook-hour strong{font-size:16px;color:var(--ink,white);letter-spacing:-.4px}
.outlook-options{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;margin:6px 0;color:var(--sub,#bed8ec)}
.outlook-options button,.model-legend button[data-action=show-layers]{background:var(--active,#173747);color:var(--mint);border:1px solid var(--line,#396577);font-weight:600;border-radius:7px;padding:5px 8px;white-space:nowrap}
.trends{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
.trends div{padding:5px 7px;background:var(--surface,#0b1c2f);border-radius:7px;font-size:11px}
.trends svg{display:block;width:100%;height:31px}
.trends b{display:block;font-weight:600}
.day-change{display:block;color:var(--amber,#ffcf86);margin-top:5px}
.outlook-hour{min-width:0;text-align:left;overflow-wrap:anywhere}
.outlook-hour:hover,.outlook-hour:focus-visible{border-color:var(--mint)}
.outlook-hour:disabled{opacity:.64;cursor:default}
.airport-progress{font-size:12px;margin-top:6px;color:var(--sub,#adc8de)}
.airport-progress b,.wind-altitude{color:var(--mint)}
.airport-progress small,.model-follow .ahead{display:block;color:var(--sub,#9bcfff)}
.outlook-hour[aria-pressed=true]{border-color:var(--line,#45bca6);background:var(--tint,#10333e)}
.present b,.present small{color:var(--mint)}
.outlook-hour .chance{border-top:1px solid var(--line,#335268);padding-top:5px;color:var(--sub,#a0dafe)}
.outlook-hour em{font-style:normal;font-weight:600;color:var(--amber)}
.wx-hud>.outlook{width:100%;min-width:0;padding:0}
.wx-hud .outlook-button{padding:7px;gap:5px;font-size:11px}
.wx-hud:has(.outlook-body){max-height:calc(100% - 145px);overflow:auto;overscroll-behavior:contain}
@container(max-width:760px){
  :host(:is(:fullscreen,[wide-map])) .wx-hud:has(.outlook-body,.model-hours,.model-detail){
    max-height:max(130px,calc(50dvh - 105px));overflow:auto;pointer-events:auto;scrollbar-width:thin
  }
}
@container(max-width:400px){.outlook-button{padding:10px 7px;font-size:12px;gap:5px}.outlook-button small{font-size:10px}}
.risk-strip{display:flex;flex-wrap:wrap;gap:6px;scrollbar-width:thin;scrollbar-color:var(--line,#407789) var(--surface,#0b1b2a)}
.risk-strip button{display:block;text-align:left;flex:1 1 100px;max-width:100%;padding:6px 9px;background:var(--raised,#152635);border:1px solid var(--line,#395467);border-left:3px solid currentColor;border-radius:7px;font-size:11px;color:var(--amber)}
.risk-strip b{display:block;white-space:nowrap;color:var(--ink,#f2f7fb)}
.risk-strip .storm{color:var(--danger,#ff9c84)}
.risk-strip .wet{color:var(--sky)}
.risk-strip .better{color:var(--mint)}
.risk-strip button[aria-pressed=true]{border-color:currentColor}
.weather-toggle{display:block;font-size:12px;font-weight:600;color:var(--mint);margin:6px 0 0;padding:5px 0}
.weather-toggle:after{content:" ▾"}
.weather-toggle[aria-expanded=true]:after{content:" ▴"}
.trend-toggle{font-size:11px;color:var(--mint);padding:6px 2px}
.trend-toggle[aria-expanded=true] svg{transform:rotate(180deg)}
.wind-profile{display:grid;gap:2px;width:100%;margin:4px 0}
.wind-profile .wind-line{display:flex;align-items:center;justify-content:space-between;gap:5px;padding:4px 6px;border-radius:5px;background:var(--surface,#091b2b);font-size:11px;color:var(--sub,#c3d9ec)}
.wind-profile .wind-line strong{display:flex;align-items:center;gap:5px;white-space:nowrap;text-align:right}
.wind-profile .wind-line.nearest{background:var(--active,#104044)}
.wind-profile .wind-line.nearest>*{color:var(--mint)}
.model-follow{border-left:2px solid var(--sky)}
.model-follow b{color:var(--sky)}
.model-labels text{filter:drop-shadow(0 1px 2px #061323)}

.follow-weather{display:block;width:100%;border-radius:9px;background:var(--raised,#11293b);text-align:left;line-height:1.5;padding:8px 10px;margin:8px 0;font-size:12px}
.follow-weather b{color:var(--mint);margin:0}
.wx-values{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:12px 0}
@container(min-width:720px){
  .weather+.report .wx-values{grid-template-columns:repeat(4,minmax(0,1fr))}
}
.wx-values div{padding:9px 10px;background:var(--raised,#14293e);border:1px solid var(--line,#263f55);border-radius:10px}
.wx-alert.severe{color:var(--danger,#ffac9b);border-color:var(--line,#bd604c)}
.wx-alert.caution{color:var(--amber);border-color:var(--line,#967144)}
.wind-row svg{width:32px;height:32px;color:var(--mint)}
.wind-row{display:grid;align-items:center;grid-template-columns:1fr 32px 1.3fr 1.45fr;gap:4px;padding:7px 0;border-top:1px solid var(--line);font-size:clamp(11px,2cqw,13px)}
.wind-row b{color:var(--sky)}
.wx-title{grid-column:1/-1;color:var(--mint);letter-spacing:.3px;padding:3px 0;border-bottom:1px solid var(--line)}
.layers .wx-opacity{grid-column:1/-1}
.layers input[data-opacity]{width:45%;flex:1}
.rain-canvas{display:block;width:600px;height:500px;pointer-events:none}
.windsock{cursor:pointer;filter:drop-shadow(0 1px 2px #061325)}
.windsock:focus-visible{outline:2px solid var(--mint)}
@media(prefers-reduced-motion:no-preference){
  .flow{animation:wind-flow var(--period) linear infinite}
  .droop{animation:droop 3s ease-in-out infinite alternate}
  .flutter{animation:flutter var(--duration) ease-in-out infinite alternate}
}
@keyframes wind-flow{to{stroke-dashoffset:-18}}
@keyframes droop{from{transform:scaleX(.55) rotate(-3deg)}to{transform:scaleX(.53) rotate(3deg)}}
@keyframes flutter{
  0%{transform:rotate(-3deg) scaleX(var(--len))}
  40%{transform:rotate(2deg) scaleX(var(--len))}
  75%{transform:rotate(-1deg) scaleX(var(--gust))}
  100%{transform:rotate(4deg) scaleX(var(--len))}
}
.wx-hud{position:absolute;top:54px;left:14px;display:grid;gap:4px;justify-items:start;max-width:min(315px,88%);pointer-events:none}
.plot{position:relative}
:host(:is(:fullscreen,[wide-map])) .plot{height:100%}
.plot:has(.forecast)+.wx-hud{top:84px}
.wx-hud>*{pointer-events:auto;border-radius:8px;background:var(--surface,#091626f7);border:1px solid var(--line,#365367);padding:5px 8px;font-size:11px;color:var(--ink,#cee5fa);max-width:100%}
.wx-station{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}
.rain-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.rain-bar a{color:var(--sky);text-decoration:underline;font-size:11px}
.rain-bar button{color:var(--mint);font-weight:650}
.rain-bar button[hidden]{display:none}
.rain-bar button[aria-pressed=true]{color:var(--amber)}
.rain-bar span{color:var(--ink,#dfeefa)}
.wx-presets{grid-column:1/-1;display:flex;gap:4px}
.wx-presets button,.model-hours button{border-radius:6px;padding:6px;background:var(--active,#173747);border:1px solid var(--line,#396577);font-size:11px;text-align:center;color:var(--mint);flex:1}
.wx-presets button:hover,.model-hours button[aria-pressed=true]{background:var(--mint);color:var(--surface,#04222d)}
.model-legend{gap:6px 10px;font-variant-numeric:tabular-nums}
.model-legend strong{color:var(--ink,#e2efff)}
.model-hours{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;width:100%}
.model-hours.extended{grid-template-columns:repeat(4,minmax(0,1fr))}
.model-hours.extended button{padding:5px 0}
.model-hours button:disabled{opacity:.45}
.model-detail{display:grid;gap:3px;width:100%;border-top:1px solid var(--line,#335168);padding:6px 0}
.model-detail b{color:var(--mint)}
.wx-hud:has(.model-hours,.model-detail){max-height:calc(100% - 136px);overflow:auto;overscroll-behavior:contain}
:host(:not(:fullscreen,[wide-map])) .plot:has(.replay-mark) .map{max-height:max(240px,calc(100dvh - 238px))}
/* Keep the expanded clock outside the aircraft hit area on a dashboard. */
:host(:not(:fullscreen,[wide-map])) .scope .wx-hud:has(.model-hours,.model-detail){
  position:static;display:flex;flex-wrap:wrap;max-width:100%;max-height:none;padding:6px;background:var(--surface,#091727)
}
:host(:not(:fullscreen,[wide-map])) .model-legend:has(.model-hours,.model-detail){width:100%;padding:8px}
@container(min-width:760px){
  :host(:not(:fullscreen,[wide-map])) .model-hours{grid-template-columns:repeat(10,minmax(0,1fr))}
  :host(:not(:fullscreen,[wide-map])) .model-hours.extended{grid-template-columns:repeat(8,minmax(0,1fr))}
  :host(:not(:fullscreen,[wide-map])) .model-hours button{padding:7px 0}
  :host(:not(:fullscreen,[wide-map])) .model-detail{display:flex;flex-wrap:wrap;gap:4px 10px}
}
@container(max-width:540px){
  .wx-hud{left:8px;top:45px}
  .plot:has(.forecast)+.wx-hud{top:69px}
  .wx-hud>*{font-size:10px;padding:4px 6px}
  .wx-station{max-width:60cqw}
  :host(:not(:fullscreen,[wide-map])) .scope .wx-hud:not(:empty){position:static;display:flex;flex-wrap:wrap;max-width:100%;padding:5px;background:var(--surface,#091727)}
  :host(:not(:fullscreen,[wide-map])) .wx-station{max-width:100%}
  .windsock text{font-size:14px}
  .model-labels text{font-size:12px}
}
.report code{display:block;margin-top:6px;font-size:13px}
footer{justify-content:space-between;gap:10px;flex-wrap:wrap;padding:14px 20px}
.links{gap:18px;flex-wrap:wrap}
a{gap:3px;color:var(--mint,#8adcd8);font-size:12px;text-decoration:none}
a:hover{text-decoration:underline}
.credit{color:var(--sub,#8fa4bb);font-size:11px}
main.expanded{display:block}
.expanded aside{border-left:none}
.expanded .list{height:auto;max-height:290px;min-height:0;flex:none}
.expanded .chart{max-width:1100px;margin:auto}
@media(prefers-reduced-motion:no-preference){
  .signal.mint i{animation:pulse 3s ease-in-out infinite}
  @keyframes pulse{50%{box-shadow:0 0 0 6px #61f2d208,0 0 14px #61f2d28a}}
}
@container(max-width:900px){
  .stats button{gap:9px;padding-inline:13px}
  .details button{padding:12px;gap:8px}
  .details button div{min-width:16%}
  .details .mark{display:none}
  .row{padding:12px 11px;gap:7px}
  .row small{font-size:11px}
  .row small svg{display:none}
}
@container(max-width:755px){
  main{display:block}
  aside{border-left:none}
  .list{min-height:0;height:auto;flex:none;max-height:254px}
  .empty{min-height:150px}
  .stats button{padding:12px 0;justify-content:center}
  .details .mark{display:grid}
  .row{padding:12px 15px;gap:10px}
  .row small svg{display:inline-block}
  header{padding:14px;gap:10px}
  header img{width:42px;height:42px}
  nav button{padding:14px 0 12px}
  footer{padding:14px;justify-content:center;text-align:center}
  .links{justify-content:center}
}
@container(max-width:540px){
  header img{width:38px;height:38px}
  .name strong{font-size:16px;letter-spacing:-.25px}
  .location{font-size:10px;gap:6px;margin-bottom:3px}
  .flag{width:16px;height:11px}
  .time>span:last-child{font-size:10px;letter-spacing:0}
  .signal{font-size:10px}
  .stats button{text-align:center}
  .stats span,.details .mark,.weather .wide{display:none}
  .stats small,.details small,.extra small{font-size:11px}
  .details button div{min-width:16%}
  .details b,.extra b{font-size:13px}
  .identity strong{font-size:15px}
  .range,.zoom{left:8px}
  .maptools,.range{top:8px}
  .maptools,.clear{right:8px}
  .zoom,.clear{bottom:8px}
  .range{font-size:11px;padding:6px 8px}
  .zoom button,.maptools button{height:33px;width:33px}
  .weather{font-size:12px;padding:12px;gap:12px}
  .weather b{font-size:12px}
  .weather span{gap:5px}
  .weather svg{width:17px}
  .row small svg{display:none}
  .map .target text{font-size:15px}
  .links{gap:12px}
  .stamp{justify-content:center}
}
@container(max-width:385px){
  .details button{padding:12px 9px;gap:6px}
  .details button div{min-width:15%}
  .details small,.details button div small{font-size:10px}
  .details b{font-size:12px}
  .weather{gap:8px;padding-inline:9px}
  .weather em{padding:3px}
  .row{padding:12px 10px;gap:6px}
  .links a{font-size:11px}
  .links{gap:8px}
  nav{gap:2px;padding-inline:4px}
  nav button{font-size:12px}
  .credit{font-size:10px}
  header{padding:12px 10px;gap:8px}
  header img{width:32px;height:32px}
  .stats strong{font-size:19px}
}
.library{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px clamp(10px,2cqw,22px);background:var(--surface,#0e1b2d);border-top:1px solid var(--active,#20374d)}
.library button,.instrument-toggle{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:7px 11px;border:1px solid var(--line,#314e66);border-radius:9px;background:var(--raised,#112739);color:var(--sub,#c7e3f8);font-size:12px;font-weight:600}
.library button:first-child,.library button[aria-pressed=true],.play-options button[aria-pressed=true]{color:var(--mint);background:var(--active,#123b42);border-color:var(--line,#33706e)}
.library button:last-child{margin-left:auto}
.library-dialog{width:min(94vw,490px)}
.library-dialog .alert-top{position:sticky;top:0;z-index:2;background:var(--raised,#10263a)}
.history-date,.range-fields,.rank,.axis{display:flex;gap:8px;align-items:center;justify-content:space-between}
.history-date small{text-align:right}
.rotor-tools{margin-top:8px}
.library-dialog.rotor-open,.library-dialog:has(.rotor-demo:not(:empty)){width:min(94vw,680px)}
.rotor-centre:not([hidden]){display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-top:8px}
.rotor-centre small,.library-results .scene-badge,.demo-panel output{color:var(--mint);font-weight:600}
.rotor-demo .roll-strip>svg{max-height:210px}
.rotor-demo .roll-strip small{display:block;line-height:1.5}
.library-dialog:has(.rotor-demo:not(:empty)),.library-dialog.rotor-open{overflow:auto;overscroll-behavior:contain}
.library-dialog:has(.rotor-demo:not(:empty)) .library-results{max-height:none;overflow:visible}
.rotor-highlights{flex:1 0 100%;gap:4px}
.rotor-highlights button{padding:5px 8px;font-size:12px}
.rotor-highlights button:disabled{opacity:.5}
.rotor-highlights button[aria-pressed=true]{color:var(--mint);border-color:currentColor;background:var(--active,#17414c)}
.record[data-highlight]:not([data-highlight=""]) span:last-child small:last-child{color:var(--mint);font-weight:600}
/* Keep search, date and scene filters above a separate scrolling result list. */
@media(min-height:530px){
  .library-dialog.rotor-open[open]:has(.rotor-demo:empty){display:flex;flex-direction:column;overflow:hidden}
  .library-dialog.rotor-open:has(.rotor-demo:empty) .library-body{display:flex;flex-direction:column;min-height:0;overflow:auto}
  .rotor-open .library-body>:not(.library-results){flex:none}
  .rotor-open .library-results{min-height:85px;scrollbar-gutter:stable}
}
.demo-panel{display:grid;gap:6px;padding:8px 0;text-align:center}
.demo-panel .clip-filters{justify-content:center;flex-wrap:wrap}
.library-body .demo-panel input{padding:0;margin:0;accent-color:var(--mint)}
.library-dialog.demo-full[open]{position:fixed;inset:0;margin:0;width:100vw;max-width:none;height:100dvh;max-height:none;box-sizing:border-box;border-radius:0}
.library-dialog.demo-full .library-body>:not(.rotor-demo),.library-dialog.demo-full>.alert-top{display:none}
.library-dialog.demo-full .library-body{display:grid;align-items:center;min-height:calc(100dvh - 32px)}
.demo-full .rotor-demo .roll-strip>svg{width:100%;height:min(70vw,clamp(130px,calc(100dvh - 240px),70dvh));max-height:none}
.demo-full .demo-panel{max-width:740px;margin:auto}
.rotor-strip[data-rotor=flight] .landing-beam{display:none}
.rotor-strip[data-rotor=flight] .roll-shadow{opacity:.18}
.library-dialog select{max-width:100%;font-size:13px}
.activity select{width:100%}
.activity-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:12px 0}
.activity-stats.records{grid-template-columns:1fr 1fr}
.activity-stats>.stat{text-align:left;padding:9px 7px;border:1px solid var(--line,#294a60);border-radius:10px;background:var(--raised,#10283b);overflow-wrap:anywhere}
.activity-stats small{font-size:11px}
.activity-stats strong{color:var(--mint);font-size:19px}
.records strong{font-size:16px}
.activity-title,.activity summary{font-size:13px;font-weight:650;color:var(--mint);padding:8px 0}
.activity summary{cursor:pointer;border-top:1px solid var(--line,#28445a)}
.rank{font-size:12px;padding:4px 8px;overflow-wrap:anywhere}
.rank b{color:var(--sky)}
.hour-bars{display:grid;grid-template-columns:repeat(24,1fr);gap:2px;height:82px;background:repeating-linear-gradient(transparent 0 19px,var(--active,#234358) 19px 20px)}
.hour-bars button{display:flex;align-items:end}
.hour-bars button:before{display:block;content:"";width:100%;height:max(3px,var(--height));border-radius:4px 4px 0 0;background:linear-gradient(var(--mint),#3088b3)}
.hour-bars button:disabled:before{background:var(--line,#375367)}
.axis{font-size:10px;color:var(--sub);margin:5px 0}
.range-fields label{color:var(--sub);font-size:12px;min-width:0;flex:1}
.range-fields input{color-scheme:inherit;display:block;font:14px system-ui;padding:8px 3px;min-width:0}
.play-airport{background:var(--mint);color:var(--surface,#03232d);width:100%;border-radius:9px;padding:10px;text-align:center;font-weight:700}
.play-airport:not(:disabled):hover{background:var(--mint,#97ffe9)}
.activity [role=status]{margin-top:6px;color:var(--amber)}
.replay-planes{max-height:225px;overflow:auto;margin-top:8px}
.replay-planes button{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:8px;font-size:12px;width:100%;border-top:1px solid var(--line,#264359)}
.replay-planes button[aria-pressed=true]{background:var(--active,#17414c)}
.replay-planes b,.airport-replay>b{color:var(--mint)}
.flight-guidance [data-fix-heading][hidden]{display:none!important}
.cockpit-panel .journey-body [data-journey-clock]{display:none}
.journey-evidence{margin:5px auto;max-width:420px}
.journey-evidence>div{text-align:left;padding:8px 12px;background:var(--raised,#132538);border-radius:8px;line-height:1.45;font-variant-numeric:tabular-nums}
.journey-evidence b,.landing-cue{color:var(--mint)}
.landing-cue{font-size:11px;white-space:normal}
.journey-body .rotor-strip>svg{max-height:clamp(110px,20dvh,180px)}
.journey-rail{min-width:0;width:100%}
.chapter-bar{display:flex;margin:0 7px 2px;height:5px;border-radius:3px;background:var(--line)}
.chapter-bar i{box-sizing:border-box;background:var(--mint);border-inline-start:2px solid var(--text,#fff)}
.chapter-bar i:last-child{border-inline-end:2px solid var(--text,#fff)}
.chapter-bar .gap{background:repeating-linear-gradient(115deg,transparent 0 4px,var(--sub) 4px 6px)}
.chapter-bar .runway{background:var(--amber)}
.chapters{grid-column:1/-1;display:flex;max-width:100%;min-width:0;gap:4px;flex-wrap:wrap;justify-content:center;max-height:60px;box-sizing:border-box;overflow-y:auto;padding:2px;scrollbar-width:thin;overscroll-behavior:contain;scroll-snap-type:y mandatory}
.timeline .chapters button{scroll-snap-align:start;scroll-margin-top:2px;height:26px;box-sizing:border-box;white-space:nowrap;font-size:11px;padding:4px 7px;border-radius:6px}
.chapters button.runway,.journey-contact{color:var(--amber)}
.chapters button.gap{color:var(--sub);border-style:dashed}
.chapters button[aria-pressed=true]{border-color:currentColor}
.journey-stage{position:absolute;left:10px;bottom:56px;width:calc(100% - var(--flightwidth,45vw) - 36px);height:36%;z-index:2;pointer-events:none}
.journey-stage .roll-strip{box-sizing:border-box;display:grid;position:relative;height:100%;grid-template-rows:auto minmax(0,1fr);grid-template-columns:100%;margin:0;padding:4px;background:var(--raised,#102639);border-radius:12px}
.journey-stage .roll-strip>svg{grid-area:2/1;max-height:none;width:100%;height:100%}
.journey-stage .runway-reason{display:none}
.journey-stage[data-film=Cinema]{height:60%}
:host([flight-deck]) .scope .plot:has(.journey-stage) .map{align-self:start;height:calc(64% - 62px)!important}
:host([flight-deck]) .scope .plot:has([data-film=Cinema]) .map{height:calc(40% - 62px)!important;margin-top:0}
@media(max-width:759px),(max-aspect-ratio:1/1){
  .journey-stage{width:calc(100% - 20px);bottom:46%;height:19%}
  .journey-stage[data-film=Cinema]{height:27%}
  :host([flight-deck]) .scope .plot:has(.journey-stage) .map{height:calc(35% - 58px)!important}
  :host([flight-deck]) .scope .plot:has([data-film=Cinema]) .map{height:calc(27% - 58px)!important}
}
.tv-queue{white-space:normal;overflow-wrap:anywhere;color:var(--mint)}
.journey-body{grid-column:1/-1;min-width:0;text-align:center;font-size:12px}
/* Keep the inline radar and transport in the same viewport, even under
   the HA app bar. Only the lower evidence pane needs its own scroll. */
.chart:has(>.journey-player){--journey-map:38dvh;--journey-film:17dvh}
.chart:has(>.journey-player[data-size=Film]){--journey-map:28dvh;--journey-film:26dvh}
.chart:has(>.journey-player[data-size=Radar]){--journey-map:49dvh;--journey-film:12dvh}
@container(max-width:480px){
  .chart:has(>.journey-player){--journey-map:min(34dvh,76cqw)}
  .chart:has(>.journey-player[data-size=Film]){--journey-map:min(24dvh,56cqw)}
  .chart:has(>.journey-player[data-size=Radar]){--journey-map:min(43dvh,90cqw)}
}
:host(:not(:fullscreen,[wide-map])) .chart:has(>.journey-player) .plot .map{height:clamp(145px,var(--journey-map),560px);min-height:0}
.chart>.journey-player{padding:6px 10px;gap:4px 6px}
.chart>.journey-player button{padding:5px 8px}
.chart>.journey-player .journey-body{display:grid;grid-template-columns:minmax(0,1fr);align-items:start;gap:6px}
.journey-data,.journey-shot{min-width:0}
.chart>.journey-player .journey-shot .roll-strip{margin:4px 0;padding:2px}
.chart>.journey-player .journey-shot .roll-strip>svg{height:clamp(75px,var(--journey-film),310px);max-height:none;width:100%}
.chart>.journey-player .journey-shot .roll-strip small{display:none}
@container(min-width:640px){
  .chart>.journey-player .journey-body:has(.roll-strip){grid-template-columns:minmax(0,1.25fr) minmax(0,1fr)}
  .chart>.journey-player[data-size=Film] .journey-body:has(.roll-strip){grid-template-columns:minmax(0,1.8fr) minmax(0,1fr)}
  .chart>.journey-player .journey-data{max-height:calc(var(--journey-film) + 90px);overflow:auto;scrollbar-width:thin}
}
.journey-body small{display:block;font-size:11px;margin:3px}
.journey-body [data-journey-phase]{color:var(--amber);font-variant-numeric:tabular-nums}
.journey-body .flight-profile{padding:5px}
.journey-body .flight-profile svg{max-height:118px;max-width:380px;margin:5px auto}
.journey-body .report-info{color:var(--mint);font-weight:650}
.chart:has(>.journey-player[data-size=Film]) .target :is(.jet,.tag){scale:1.55;transform-box:fill-box;transform-origin:center}
@container(min-width:640px){
  .chart:has(>.journey-player[data-size=Radar]){--journey-map:min(44dvh,calc(100dvh - 400px))}
  .chart>.journey-player .journey-data:not(:has(.journey-evidence [aria-expanded=true])){max-height:none;overflow:visible}
  .chart>.journey-player[data-size=Radar] .journey-data .flight-profile svg{max-height:86px}
}
.journey-body .phase-list,.journey-body .runway-reason{display:none}
@media(max-width:600px),(max-height:500px){
  .compact-follow:not(.cockpit-panel):has(.journey-player){display:flex;flex-direction:column}
  .compact-follow:has(.journey-player)>.follow-heading{order:-2}
  .compact-follow>.journey-player{order:-1}
  .compact-follow .journey-body .roll-strip{margin:3px 0;padding:2px}
  .compact-follow .journey-body .roll-strip small{display:none}
  .compact-follow .journey-body .roll-strip>svg{max-height:clamp(94px,18dvh,156px)}
  .compact-follow .journey-body .flight-profile{margin:3px 0}
}
.compact-follow .journey-body .flight-profile svg{max-height:78px}
.plot .compact-follow:has(.journey-player) .deck-head,.compact-follow:has(.instrument-body) .timeline.journey-player{position:static}
.timeline.single{display:flex;justify-content:space-between}
.timeline .replay-duration{color:var(--sky);font-size:11px}
.local-wind{display:block;padding:6px 10px;color:var(--sky);font-size:12px}
.model-shade{opacity:var(--shade,1)}
.weather-note,.extremes{color:var(--sky);margin:5px 0}
.rain-scale{display:flex;align-items:center;flex-wrap:wrap;gap:4px}
.rain-scale i{background:#409bff;color:#071625;font:600 10px system-ui;padding:2px 4px;border-radius:4px}
.rain-scale i:nth-child(2){background:var(--mint,#34d6ad)}
.rain-scale i:nth-child(3){background:var(--amber,#ffc15d)}
.rain-scale i:nth-child(4){background:var(--danger,#ff705b)}
.wx-hud .outlook-button{position:sticky;top:0;z-index:2;background:var(--raised,#102639)}
.wx-hud .outlook-button:hover{background:var(--active,#193b50)}
.wx-hud .risk-strip button{padding:5px 7px;line-height:1.3}
.compact-follow:has(.instrument-body):not(:has(.series,.progress,.follow-weather)){height:auto}
.compact-follow:not(:has(.series,.progress,.follow-weather)) .instrument-body{flex-basis:auto}

.library-body{padding:14px 16px}
.scene-library[open]{display:flex;flex-direction:column;width:min(94vw,590px)}
.scene-library .library-body{display:flex;flex-direction:column;min-height:0;overflow:auto}
.scene-library .library-body>:not(.library-results){flex:none}
.scene-library .library-results{min-height:105px;scrollbar-width:thin}
.catalogue[open]{width:min(94vw,1060px);display:flex;flex-direction:column;overflow:hidden}
.guide-search,.guide-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:12px;padding:12px}
.guide-search{grid-template-columns:2fr 1fr}
.guide-search>*{padding:9px;min-width:0;font-size:14px}
.guide-body{padding-top:0;min-height:0}
.guide-list,.guide-body article{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;max-height:64dvh}
.guide-list button{display:block;width:100%;text-align:left;padding:11px 8px;line-height:1.35;border-bottom:1px solid var(--line);font-size:13px}
.guide-list b,.guide-body article b{color:var(--mint)}
.guide-list button[aria-pressed=true]{background:var(--active,#203c57);border-left:3px solid var(--mint)}
.guide-body h3,.guide-body p{margin:7px 0}
.guide-body small{color:var(--sub)}
.guide-body .enlarge{display:block;position:relative;width:100%;padding:0;overflow:hidden;border-radius:12px}
.guide-art{display:block;width:100%;height:auto;max-height:48dvh;background:#0d253b}
.guide-window:not([hidden]){display:block;overflow:hidden;margin:4% auto 28px;width:min(92%,73dvh);aspect-ratio:2}
.guide-cutout{display:block;width:100%;transform:translateY(calc(-100% * var(--row)))}
.guide-window:not([hidden])+.guide-art{display:none}
.enlarged .guide-window:not([hidden]){width:min(94%,113dvh)}
.guide-body .guide-example:not([hidden]){display:block;overflow-wrap:anywhere}
.guide-body .view-art{font-size:12px;color:var(--mint);padding:6px}
.guide-art .roll-plane{transform:none}
.alerts .guide-search select,.alerts .scene-tools select,.alerts .scene-fields select{max-width:100%;width:100%}
.guide-art .landing-beam{display:none}
.guide-body .enlarge span:last-child{position:absolute;right:5px;bottom:2px;background:#0d253b;color:#9eeae4;border-radius:6px;padding:3px 6px;font-size:12px}
@media(max-width:680px){
 .guide-body{display:flex;flex-direction:column;gap:6px;overflow:auto}
 .guide-list{max-height:21dvh;flex:none}
 .guide-body article{max-height:none;overflow:visible}
 .guide-search{grid-template-columns:1.1fr 1fr;gap:4px}
}
.catalogue.enlarged{width:94vw}
.enlarged :is(.guide-search,.guide-list){display:none}
.enlarged .guide-body{display:block;overflow:auto}
.enlarged .guide-body article,.enlarged .guide-art{max-height:76dvh}
.scene-tools{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:5px;margin:7px 0}
.scene-tools select{min-width:0;padding:6px}
@container (max-width:480px){.scene-tools{grid-template-columns:1fr 1fr}.scene-tools select{grid-column:1/-1}}
@media(max-width:600px){.scene-tools{grid-template-columns:1fr 1fr}.scene-tools select{grid-column:1/-1}}
.scene-tools button.watch{width:auto;white-space:nowrap;font-size:12px;padding:7px}
[data-sast]{font-variant-numeric:tabular-nums}
[data-sast][aria-invalid=true]{outline:1px solid var(--amber)}
.scene-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;font-size:12px}
.scene-fields select,.scene-fields input{min-width:0;box-sizing:border-box;width:100%}
.scene-fields select{padding:8px 4px;font-size:13px}
.scene-library .scene-play{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:12px;width:100%;padding:12px 6px;border-top:1px solid var(--line);text-align:left;font-size:13px;overflow-wrap:anywhere}
.scene-play small{display:block;margin-top:3px;color:var(--sub)}
.scene-play time,.scene-play strong{font-variant-numeric:tabular-nums;color:var(--mint)}
.scene-play:hover,.scene-play:focus-visible{background:var(--active,#173747)}
.activity[open]{width:min(94vw,752px);display:flex;flex-direction:column;overflow:hidden}
.activity .library-body{overflow:auto;overscroll-behavior:contain;min-height:0;scrollbar-width:thin}
.activity .alert-top,.play-dock{flex:none}
.play-dock{background:var(--raised,#10263a);border-top:1px solid var(--line,#294a60);padding:0 16px 12px}
.play-dock .range-label{border-top:0}
.play-dock [role=status]:empty{display:none}
.activity .rank em{display:inline-block;min-width:22px;font-style:normal;color:var(--sub)}
.coverage-label{color:var(--sky)}
.means,.logbook,.alignment,.wx-compare>div{border:1px solid var(--line,#28475b);border-radius:10px;padding:9px;background:var(--raised,#10283b)}
.means{margin:5px 0;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.means b,.logbook b,.wx-compare b,.alignment b{color:var(--mint);font-size:13px}
.heat-scroll{overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line,#407789) var(--surface,#091626);padding:2px 0 6px}
.heat-grid{display:grid;grid-template-columns:38px repeat(24,minmax(24px,1fr));gap:3px;align-items:center;font-size:11px;text-align:center}
.heat-grid button{height:25px;background:rgba(47,174,164,var(--heat));border:1px solid var(--line,#28475b);border-radius:5px;font-variant-numeric:tabular-nums}
.heat-grid button:not(:disabled){color:white;text-shadow:0 1px 3px #001d26}
.heat-grid button:hover:not(:disabled){outline:1px solid var(--mint)}
.heat-grid>small:nth-child(25n+1){position:sticky;left:0;background:var(--surface,#0c1a2b);font-size:11px;line-height:25px;z-index:1}
.heat>small{display:block;padding-bottom:8px}
.logbook{margin:12px 0;overflow-wrap:anywhere}
.logbook small,.alignment small,.wx-compare span{display:block;margin:4px 0;color:var(--sub)}
.logbook summary{cursor:pointer;margin-top:8px;color:var(--sky)}
.log-totals{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-size:12px;margin:8px 0}
.log-totals b{display:block;font-size:20px}
.logbook button,.details :is(.reg-history,.model-lookup),.wind-altitude button{background:var(--active,#15394c);color:var(--mint);border:1px solid var(--line,#305a6a);padding:7px 10px;border-radius:8px;margin-top:5px;font-size:12px;width:fit-content}
.star-item [data-confirm]{color:var(--amber)}
.airframe-icon:has(svg[width="96"]){width:104px}
.airframe-icon{float:left;display:grid;place-items:center;color:var(--mint);width:52px;height:52px;margin:0 12px 5px 0;border:1px solid var(--line,#305f6f);border-radius:14px;background:radial-gradient(circle,var(--active,#164152),var(--raised,#0c2236))}
.profile .identity-note{display:block;margin:6px 0 0}
.profile :is(.reg-history,.model-lookup){clear:both;overflow-wrap:anywhere}
.flight-strip{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:3px 11px;padding:6px 8px;background:var(--tint,#123042);border-radius:9px;color:var(--ink,#ddecfa);font-size:12px;font-variant-numeric:tabular-nums}
.flight-strip span{white-space:nowrap}
.compact-follow:has([data-timeline]) .flight-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));min-height:42px;gap:3px 5px;font-size:11px;align-content:center}
.compact-follow:has(.instrument-body [data-chart]):has([data-timeline]){height:calc(100dvh - 145px)}
.flight-strip i,.track-arrow{color:var(--mint);display:inline-block;font-style:normal;font-weight:800}
.mini-follow{position:absolute;bottom:55px;right:12px;width:min(290px,calc(100% - 24px));padding:6px 8px;font-size:12px;line-height:1.4;border:1px solid var(--line,#36566e);border-radius:12px;background:var(--surface,#091926f2);box-shadow:0 4px 14px #0003}
.mini-follow>b{color:var(--mint)}
.mini-follow button{float:right;padding:0 5px;font-size:16px}
.mini-follow .flight-strip{clear:both;justify-content:start;gap:2px 8px;padding:3px 5px;font-size:11px}
@container(max-width:520px){.mini-follow{bottom:42px;right:6px;width:calc(100% - 12px);padding:3px 5px}.mini-follow .flight-strip{font-size:10px;gap:2px 6px}}
.contact-note{display:block;margin:5px 0}
.series-grid:has(.series:only-child){grid-template-columns:1fr}
.wx-compare{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:7px 0;font-size:12px;overflow-wrap:anywhere}
.wx-compare b,.alignment b{font-size:12px}
.wx-compare>small{grid-column:1/-1;line-height:1.4}
.wx-compare>div,.alignment{padding:6px 8px}
.alignment{margin:5px 0;font-size:12px}
.wx-compare span,.alignment small{margin:2px 0;line-height:1.35}
.wind-altitude button{padding:3px 6px;margin:0 0 0 3px}
.activity .range-fields input{padding:5px;margin-bottom:6px}
.activity .rank{width:100%;text-align:left;padding:8px 4px}
.activity .stat:hover:not(:disabled),.activity .rank:hover,.week button:hover:not(:disabled){background:var(--active,#173b50)}
.activity .stat small,.activity .stat strong,.coverage small,.week small,.star-item small,.flight-summary small{display:block}
.coverage{font-size:12px;color:var(--sub,#b5ccdf)}
.coverage b,.week b,.flight-summary b,.away b,.star-item b{color:var(--mint)}
.week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;margin:9px 0 3px}
.week button{display:flex;flex-direction:column;justify-content:end;align-items:center;gap:3px;padding:5px 0;background:var(--raised,#112739);border-radius:6px;font-size:11px}
.week i{width:50%;background:linear-gradient(var(--mint,#61f2d2),#2488b5);border-radius:4px}
.week small{font-size:10px}
.activity .hour-bars button[aria-pressed=true]{outline:2px solid var(--amber);border-radius:3px}
.hour-info{color:var(--amber);font-size:12px;margin-bottom:8px}
.flight-summary{padding:10px;background:var(--raised,#102b40);border-radius:10px;text-align:left;font-size:12px}
.star-flight,.star-item button,.favourites form button,.clear-history,.timeline [data-action=back-replay]{border-radius:8px;padding:8px 12px;color:var(--mint);border:1px solid var(--line,#315769);background:var(--tint,#133348);font-size:12px;font-weight:600;overflow-wrap:anywhere}
.star-flight{color:var(--amber);margin:6px 12px;justify-self:start}
.favourites form{display:grid;gap:8px;margin-bottom:10px}
.favourites label{display:flex;align-items:center;justify-content:space-between;gap:6px}
.favourites form input{margin:0}
.favourites form button{background:var(--mint);color:var(--surface,#04222d)}
:is(.favourites form button,.alerts .confirm,.model-hours button[aria-pressed=true]):not(:disabled):hover{
  background:var(--mint);box-shadow:inset 0 0 0 2px var(--surface,#04222d)
}
.star-item{padding:12px 0;border-top:1px solid var(--line,#294a60);margin-top:10px}
.star-item button,.flight-summary button{margin:6px 5px 4px 0}
.star-item summary{cursor:pointer;color:var(--sky)}
.timeline [data-action=back-replay]{grid-column:1/-1}
.play-options:has([data-action=back-replay]){flex-wrap:wrap}
@media(max-height:440px){.activity[open]{display:block;overflow:auto}.activity .library-body{overflow:visible}}
@container(max-width:400px){.library button{padding:6px 8px;font-size:11px}.library button:last-child{margin-left:0}}

.library-body input{width:100%;border:1px solid var(--line,#3b566c);background:var(--surface,#081728);color:inherit;padding:10px;border-radius:10px;font-size:16px;margin-bottom:8px}
.library-body input:focus{outline:1px solid var(--mint)}
.library-results{max-height:53dvh;overflow:auto;margin-top:12px;overscroll-behavior:contain}
.library-results>strong{display:block;color:var(--mint);padding:8px 6px;background:var(--tint,#123044);position:sticky;top:0}
.airport-choice,.record{display:flex;align-items:center;gap:8px;width:100%;border-bottom:1px solid var(--line);justify-content:space-between;overflow-wrap:anywhere}
.airport-choice button:first-child,.record{padding:10px 6px}
.airport-choice button:first-child{flex:1}
.airport-choice button:last-child{padding:8px 12px;color:var(--mint);font-size:21px}
.record span:last-child{font-size:12px;text-align:right;flex:none}
.record b{color:var(--mint)}
.quality{white-space:normal!important;font-size:11px}
.archive-label{color:var(--amber);font-size:12px}
.replay-mark{max-width:calc(100% - 24px)}
.progress{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:9px 0;padding-top:9px;border-top:1px solid var(--line,#29445b);font-size:11px;color:var(--sub)}
.progress b{display:block;font-size:13px;color:var(--ink,#f1f7ff)}
.play-options{grid-column:1/-1;display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap}
.play-options button{min-width:38px}
.play-options button[aria-pressed=true]{background:var(--line,#18524e);border-color:var(--line,#48b9a9)}
.play-options button:disabled{opacity:.5}
.instrument-toggle{margin-top:5px;padding:5px 9px}
.instrument-body{text-align:left;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--line,#407789) var(--surface,#091626)}
.compact-follow:has(.instrument-body){display:flex;flex-direction:column;height:auto}
.compact-follow:has(.instrument-body)>:not(.instrument-body){flex:none}
.compact-follow .instrument-body{flex:0 1 auto;min-height:96px}
.compact-follow:has(.instrument-body) .timeline{position:sticky;top:0;z-index:1;background:var(--surface,#091626);border-radius:8px;padding:3px 0}
.compact-follow .play-options{gap:4px}
.compact-follow .play-options button{min-width:26px;padding:5px}
.compact-follow .play-options button:disabled{padding:5px}
.compact-follow .timeline>button{min-width:56px;text-align:center}
.compact-follow .timeline .report-gap{margin:0}
.scope-info.compact-follow{max-height:calc(100% - 130px);overflow:auto;overscroll-behavior:contain}
@container(max-width:899px){
  .scope-info.compact-follow{max-height:max(145px,calc(50dvh - 93px))}
}
@media(max-height:480px) and (min-width:610px){
  .scope-info.compact-follow{left:auto;right:10px;transform:none;bottom:60px;width:32%;max-height:calc(100dvh - 125px)}
}
@container(min-width:900px){
  .scope-info.compact-follow.airport-replay{left:auto;right:14px;transform:none;top:65px;bottom:auto;width:min(350px,31%);text-align:left}
  .scope-info.compact-follow:has(.instrument-body){left:auto;right:14px;transform:none;bottom:70px;width:min(350px,31%)}
}
/* Full path uses a separate strip so the last point stays clear of the controls. */
:host(:is(:fullscreen,[wide-map])) .plot:has(.flight-path){
  display:grid;grid-template-rows:minmax(0,1fr) auto;padding:0 0 57px;gap:4px
}
:host(:is(:fullscreen,[wide-map])) .plot:has(.flight-path) .compact-follow{
  position:static;transform:none;justify-self:center;max-height:35dvh;max-width:96%;width:min(590px,96%)
}
:host(:is(:fullscreen,[wide-map])) .plot:has(.flight-path) .map{min-height:0;min-width:0}
@media(min-aspect-ratio:3/2) and (min-width:760px){
  :host(:is(:fullscreen,[wide-map])) .plot:has(.flight-path){
    grid-template-columns:minmax(0,1fr) min(32%,360px);grid-template-rows:100%;padding:0 10px 0 0
  }
  :host(:is(:fullscreen,[wide-map])) .plot:has(.flight-path) .compact-follow{align-self:start;margin-top:62px;max-height:calc(100dvh - 130px);width:100%}
}
@container(max-width:334px){
  .watch-list,.display-settings{width:29px;height:32px}
  .row .badge,.weather .icon:first-child,.range .icon,header img{display:none}
  .row:not(.schedule){grid-template-columns:1.25fr 1fr 1fr}
  .stats small{font-size:10px}
  .identity small{font-size:9px}
  .name strong{font-size:14px}
  .links{row-gap:6px}
}
.patterns> b,.patterns .weekly-range{display:block;margin:9px 0;color:var(--mint)}
.week-progress{display:flex;align-items:center;gap:9px;margin:8px 0}
.week-progress progress{flex:1;min-width:48px;width:76px;accent-color:var(--mint)}
.activity button.week-line{width:100%;text-align:left;color:var(--sky);border-bottom:1px solid var(--line,#254058);min-height:36px}
.activity button.week-line:is(:hover,:focus-visible){background:var(--raised,#18354a)}
.activity .hour-bars .missing{background:repeating-linear-gradient(135deg,#25374a88 0 2px,transparent 2px 6px)}
.activity .hour-bars .missing:before{display:none}
.visit-filters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;align-items:end;margin-block:8px}
.visit-filters :is(input,select){margin:0;width:100%;min-width:0;box-sizing:border-box}
.visit-filters label{display:grid;grid-template-columns:minmax(0,1fr);gap:3px;color:var(--sub);font-size:11px}
.favourites .save-visit{display:flex;align-items:center;gap:8px;color:var(--mint)}
.favourites .save-visit input{flex:none;width:18px;height:18px;accent-color:var(--mint)}
.week-line{display:grid;grid-template-columns:1.2fr 1fr auto;gap:10px;align-items:center;padding:5px 0;font-size:12px;overflow-wrap:anywhere}
.week-line meter{width:100%;min-width:0;accent-color:var(--mint)}
.week-line meter::-webkit-meter-optimum-value{background:var(--mint)}
.week-line span:last-child{font-variant-numeric:tabular-nums;color:var(--sub)}
.activity .retention,.profile .spec{color:var(--mint)}
.record-entry{display:grid;grid-template-columns:minmax(0,1fr) 35px;align-items:center}
.record-entry .record span:first-child{min-width:0}
.record-entry [data-save-record]{color:var(--amber,#ffd287);font-size:21px;min-height:40px}
.favourites textarea{box-sizing:border-box;color:inherit;background:var(--surface,#0c1b2c);padding:8px;border-radius:8px;border:1px solid var(--line,#305368);resize:vertical;font:inherit;width:100%;min-width:0}
.private-note{white-space:pre-wrap;overflow-wrap:anywhere}
.visit{padding:8px 0;border-top:1px solid var(--line);font-size:12px;color:var(--sub)}
.collection input{width:100%;min-width:0;margin:6px 0}
.logbook [hidden]{display:none}
.edge-note,.series-pending{display:block;color:var(--amber,#ffc77d);padding:5px 0}
.tracker .star-flight,.compact-follow .star-flight{margin:5px 0}
.instrument-toggle[aria-pressed=true]{color:var(--mint);border-color:var(--mint)}
.change-panel{font-size:12px;margin:6px 0;color:var(--sub)}
.change-panel summary{cursor:pointer;color:var(--sky);padding:6px 0}
.change-events{display:flex;overflow:auto;gap:5px;padding:5px 0}
.change-events button{flex:0 0 auto;color:var(--amber,#ffcc87);border:1px solid var(--line,#42536a);border-radius:7px;background:var(--raised,#12283c);padding:6px;font-size:11px;max-width:88%;white-space:normal;text-align:left}
.change-events button[aria-pressed=true]{border-color:var(--mint)}
.cross-charts{display:grid;gap:10px;margin:8px 0}
.runway-chart{position:relative;min-width:0}
.runway-chart svg{height:48px}
.runway-chart .runway-picks{display:flex;margin-top:-48px;position:relative}
.runway-picks button{text-align:center;min-width:0;flex:1;color:var(--sub);font-size:10px;height:74px;padding:48px 0 0;border-radius:5px}
.runway-picks button:is(:hover,:focus-visible,[aria-pressed=true]){color:var(--mint);background:#61f2d224;box-shadow:inset 0 -2px var(--mint)}
.runway-picks button:disabled{opacity:.35}
.runway-readout{background:var(--surface,#0b1b2b);border-radius:8px;padding:8px;margin:8px 0}
.runway-readout>b{color:var(--sky);font-size:11px}
.runway-wind{display:grid;grid-template-columns:.75fr 1fr 1.15fr;gap:4px;font-size:11px;font-variant-numeric:tabular-nums;padding:4px 0;border-bottom:1px solid var(--active,#234155)}
.runway-wind span{text-align:right}
.profile .profile-visits,.track-source{display:block;color:var(--sky);font-size:11px}

.cross-charts svg{display:block;width:100%}
.cross-charts small{display:block}
.model-hours .change-hour{position:relative;box-shadow:inset 0 -2px var(--amber,#ffc77d)}
.model-hours .change-hour:after{content:"◆";position:absolute;right:1px;top:-1px;color:var(--amber,#ffc77d);font-size:8px;text-shadow:0 1px 2px var(--surface,#0a1626)}
.display-settings+.watch-list{margin-left:0}
.display-bar{grid-template-columns:repeat(auto-fit,minmax(min(174px,100%),1fr));padding:12px 16px;background:var(--surface,#0c192a);font-size:13px}
.display-bar label{display:grid;gap:5px;min-width:0;color:var(--sub)}
.display-bar button{border:1px solid var(--line);border-radius:8px;min-height:34px}
:host([split=even]){--radar-split:1fr}
:host([split=radar]){--radar-split:2.35fr}
:host([density=compact]) .row{padding-block:7px}
:host([density=compact]) :is(header,.stats button,.tracker){padding-block:9px}
:host([density=detailed]) .row{padding-block:18px;font-size:14px}
:host([density=detailed]) .row :is(small,b){white-space:normal;overflow-wrap:anywhere}
:host([density=detailed]) .tracker small{font-size:13px;line-height:1.55}
@container(max-width:460px){header img{display:none}header{gap:6px;padding-inline:8px}}
@container(min-width:756px){.chart>.outlook .outlook-body{overflow:auto;max-height:max(280px,var(--forecast-height,58vh));scrollbar-width:thin}}
.flight-path circle{cursor:pointer;touch-action:manipulation}
.flight-path circle:is(:hover,:focus-visible,[aria-pressed=true]){fill:#61f2d2;stroke:#fff;stroke-width:2}
.route-weather{display:flex;flex-wrap:wrap;gap:5px}
.route-weather button{color:var(--sky);border:1px solid var(--line);border-radius:7px;padding:5px;font-size:11px}
.route-weather button[aria-pressed=true]{color:var(--mint);border-color:currentColor}
@keyframes runwayFlow{to{stroke-dashoffset:-24}}
@media(prefers-reduced-motion:no-preference){.runway-flow{animation:runwayFlow var(--flow-period) linear infinite}}
.spot-gallery,.type-alert{padding:10px 0;color:var(--sub);font-size:13px}
.spot-gallery summary,.type-alert summary{cursor:pointer;color:var(--mint);font-weight:600}
.spot-gallery>div{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(138px,100%),1fr));gap:8px;margin-top:10px;max-height:370px;overflow:auto}
.spot-gallery article{background:var(--raised,#13273b);border-radius:10px;padding:9px;display:flex;flex-direction:column;align-items:start;overflow-wrap:anywhere}
.spot-gallery article svg,.spot-gallery a{color:var(--sky)}
.spot-gallery strong{color:var(--mint);font-size:11px}
.type-alert small,.verification small{display:block;margin:6px 0}
.display-actions{grid-column:1/-1;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.display-actions button{padding-inline:10px;text-align:center}
.display-actions button:last-child{margin-left:auto;background:var(--active,#153c48)}
.display-bar+.freshness{margin-top:0;padding-block:5px}
.ended-flight{padding:12px;font-size:13px;background:var(--raised,#102b40);overflow-wrap:anywhere}
.ended-flight>button{float:right;width:32px;height:32px;font-size:21px;text-align:center}
.type-alert label{display:grid;gap:6px;margin:8px 0}
.type-alert select{background:var(--raised,#13273b);color:inherit;border-radius:6px;padding:8px;border:1px solid var(--line);font:inherit;max-width:100%}
.type-alert button{color:var(--mint);padding:7px 10px;background:var(--raised,#13273b);border-radius:6px}
.resize-panel span{display:flex;align-items:center;gap:6px}
.resize-panel input{min-width:0;width:100%;accent-color:var(--mint);cursor:ew-resize}
.resize-panel output{min-width:38px;font-variant-numeric:tabular-nums}
@container(min-width:756px){
  .following:not(.expanded) aside>*:not(.list){flex-shrink:0}
  :host([focus-follow]) .following:not(.expanded){grid-template-rows:auto}
  :host([focus-follow]) .following:not(.expanded) .tracker{grid-area:1/2/2/3;max-height:var(--instruments-height,68vh)}
  :host([focus-follow]) .following:not(.expanded) .chart{grid-area:1/1/2/2}
}
:host([focus-follow]) .following:not(.expanded) aside{display:none}
@container(min-width:761px){
  :host(:is(:fullscreen,[wide-map])) .wx-hud:has(.outlook-body,.model-hours,.model-detail){
    max-height:min(var(--forecast-height,58vh),calc(100% - 145px));pointer-events:auto;scrollbar-width:thin
  }
}
:host(:is(:fullscreen,[wide-map])) .instrument-body{max-height:min(var(--instruments-height,68vh),48dvh);overflow:auto}
.runway-now{padding:9px 14px;display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;width:100%;font-size:12px;color:var(--mint);background:var(--raised,#152839)}
.runway-now small,.runway-activity small{color:var(--sub);font-size:11px}
.runway-activity{margin-top:12px;font-size:13px}
.runway-activity .rank{gap:10px;text-align:right;font-size:12px}
.runway-activity .rank>b{white-space:nowrap}
.flight-profile{padding:10px;border:1px solid var(--line);border-radius:10px;margin:6px 0}
.flight-profile>div{display:flex;flex-wrap:wrap;gap:5px 12px;font-size:11px}
.flight-profile i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px}
.flight-profile svg{display:block;width:100%;border-radius:6px;background:#0b1a2d;cursor:crosshair;margin:8px 0}
.profile-cursor{transform-box:view-box}
.phase-list{max-height:95px;overflow:auto}
.phase-list button,.ended-flight>button[data-action^=ended]{color:var(--sky);padding:5px 7px;border:1px solid var(--line);border-radius:6px;margin-top:5px;float:none;width:auto;height:auto;font-size:11px}
.runway-threshold{display:block;margin:6px 0;line-height:1.5}
.runway-threshold b{white-space:nowrap}
@container(min-width:756px){
  .following:not(.expanded) .tracker{scroll-padding-top:68px}
  .following:not(.expanded) .tracker>.track-row:first-child{position:sticky;top:-13px;z-index:2;background:var(--surface,#0d2034);margin:-13px -15px 8px;padding:10px 15px;border-bottom:1px solid var(--line)}
}
.phase-list button[aria-pressed=true],.runway-threshold{color:var(--mint);font-weight:600}
.summary-detail summary{cursor:pointer;color:var(--sky);margin:6px 0}
.instrument-toggle[data-section]{display:block;text-align:left;min-height:30px}
@media(prefers-reduced-motion:no-preference){.point-halo{animation:pointGlow 1.6s ease-in-out infinite alternate}}
@keyframes pointGlow{from{opacity:.55}to{opacity:1}}
.error-history{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.error-history svg{display:block;width:100%}
.wind-comparison{max-height:90px;margin-top:8px}
.route-weather button small{display:block;font-size:10px;color:var(--sub)}
.layers select[data-limit]{background:var(--raised,#10283b);color:inherit;border-radius:6px;font:inherit;max-width:100%}
.layers .resize-panel{display:grid;grid-template-columns:minmax(0,1fr);width:100%}
.layers .resize-panel input{flex:1 1 0;width:0;min-width:0}
.layers .appearance-fields{min-width:0;grid-template-columns:minmax(0,1fr)}
.layers label:has(select[data-limit]){grid-column:1/-1;justify-content:space-between}
.discovery{font-size:13px;overflow-wrap:anywhere;padding:12px 0}
.discovery summary,.discovered strong{color:var(--mint);cursor:pointer}
.discovery small{display:block;margin:5px 0;color:var(--sub)}
.discovery button{background:var(--active,#13374d);color:var(--sky);padding:8px;border-radius:7px;margin:5px 0}
.discovered,.discover-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(165px,100%),1fr));gap:7px}
.discovered{max-height:370px;overflow:auto;margin-bottom:10px}
.discovered>small{grid-column:1/-1}
.discovered article{padding:9px;background:var(--raised,#112538);border:1px solid var(--line);border-radius:9px}
.discovered svg{display:block;color:var(--sky)}
.discover-filters select{width:100%;max-width:100%}

.panel-divider{display:none}
@container(min-width:756px){
  :host(:not(:fullscreen,[wide-map])) main:not(.expanded) :is(.chart,aside){position:relative}
  :host(:not(:fullscreen,[wide-map])) main:not(.expanded) .panel-divider{
    display:grid;place-items:center;position:absolute;z-index:4;touch-action:none;user-select:none;color:var(--sub);cursor:col-resize;
    right:-5px;top:0;bottom:0;width:10px}
  .panel-divider:before{content:"";background:currentColor;border-radius:5px;width:3px;height:42px}
  .panel-divider:hover,.panel-divider:focus-visible{color:var(--mint);background:color-mix(in srgb,var(--mint) 18%,transparent)}
  :host(:not(:fullscreen,[wide-map])) main:not(.expanded) aside .panel-divider{
    cursor:row-resize;inset:auto 10px 0;width:auto;height:9px}
  aside .panel-divider:before{width:42px;height:3px}
  :host([focus-follow]) .following:not(.expanded) .tracker{
    align-self:stretch;height:auto;min-height:0;max-height:none;contain:size;overflow:auto}
  :host([focus-follow]) .tracker .instruments b{font-size:clamp(18px,1.9cqw,25px)}
  :host([focus-follow]) .tracker .flight-profile svg{max-height:230px}
  :host([focus-follow]) .tracker .track-meta strong{font-size:16px}
}
.layers .appearance-fields .resize-panel{display:grid;grid-template-columns:minmax(0,1fr);gap:0}
.layers .resize-panel span{width:100%;min-width:0}
.layers .resize-panel input{width:100%;height:22px}
.runway-chart svg.wind-comparison{display:block;width:100%;height:55px}
.approach-chart{padding:9px;margin-block:8px;border:1px solid var(--line);border-radius:9px}
.approach-chart svg{display:block;width:100%;background:#0a1a2c;border-radius:7px;margin-top:7px}
.approach-chart circle{cursor:pointer}
.approach-chart circle:is(:hover,:focus-visible){stroke:#ffb651;stroke-width:2}
.tracking-tools{display:flex;gap:5px 8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}
.tracking-tools button{margin:0}
.tracking-tools [aria-pressed=true]{color:var(--mint)}
.ops-live{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(185px,100%),1fr));gap:7px}
.ops-live>div{padding:8px;background:var(--active,#19374a);overflow-wrap:anywhere;border-radius:7px}
.ops,.accuracy-week{display:grid;gap:8px;min-width:0;margin:8px 0;font-size:13px}
.ops svg{width:100%;max-height:245px;font-weight:bold}
.ops-key{display:flex;justify-content:center;gap:10px;flex-wrap:wrap}
.ops-totals{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
.ops-totals>*{text-align:center;overflow-wrap:anywhere;padding:7px 2px;border:1px solid var(--line);border-radius:8px;background:var(--raised,#10263b);font-size:12px}
.ops-totals strong{display:block;color:var(--mint);font-size:17px}
.ops .ops-end{display:grid;text-align:left;gap:4px;border-radius:9px;background:var(--raised,#10263b);padding:10px}
.ops button:disabled{opacity:1;cursor:default}
.accuracy-week>div{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;text-align:center;font-size:clamp(9px,1.6cqw,12px)}
.accuracy-week>div>div{display:grid;gap:4px;overflow-wrap:anywhere}
.accuracy-week>div>div>div{height:37px;display:flex;justify-content:center;align-items:flex-end;gap:2px}
.accuracy-week i{width:26%;background:currentColor}
.accuracy-week .wind{color:var(--sky)}
.accuracy-week .temp{color:var(--amber)}
.gallery-only .library-body>:is(form,.saved,.spotter,.type-alert){display:none}
.gallery-only .discovered{max-height:none;overflow:visible}
.gallery-only .discovered article{overflow-wrap:anywhere;min-width:0}
.gallery-only .discovered svg{width:100%;max-height:90px;margin:6px auto}
.spot-periods,.rare-settings{margin-block:10px}
.rare-settings select{max-width:100%}

.alerts.runway-clips{width:min(540px,94vw)}
.performance{padding:8px 0}
.performance-row{border-left:3px solid var(--mint);padding:6px 10px;margin-top:8px;background:var(--raised);border-radius:6px}
.performance-row small{display:block;font-variant-numeric:tabular-nums}
.clips-body{padding:15px;display:grid;grid-template-columns:minmax(0,1fr);gap:12px;font-size:14px}
.clip-search{display:grid;grid-template-columns:minmax(0,2fr) minmax(88px,1fr);gap:10px}
.clip-search label,.clips-body label{min-width:0}
.clip-search input,.playlists input{display:block;width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);background:var(--raised);color:var(--ink);border-radius:8px;margin-top:5px}
.director-actions,.clip-filters{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
.director-actions button,.clip-filters button{padding:6px 9px;border:1px solid var(--line);font-size:12px;border-radius:8px;background:var(--raised);color:var(--ink)}
.clip-filters button{flex:auto;padding-block:9px}
.director-actions button[aria-pressed=true],.clip-filters button[aria-pressed=true],.clip-filters .watch:enabled{background:var(--active);color:var(--mint);border-color:var(--mint)}
.clip-filters button:disabled{opacity:.55}
.director{margin-block:6px}
.queue-controls input{grid-column:1/-1;min-width:0}
.queue-controls small.clip-phase{color:var(--mint);font-variant-numeric:tabular-nums}
.clips-body select[size]{height:auto;padding:4px}
.clips-body select[size] option{padding:5px;border-radius:5px}
.world.runway-camera .trail{vector-effect:non-scaling-stroke;stroke-width:1.6px}
.radar-inset{position:absolute;bottom:58px;left:12px;width:clamp(76px,17%,140px);pointer-events:none;filter:drop-shadow(0 2px 5px #0007)}
@media(max-width:640px){.radar-inset{bottom:auto;top:45%;width:72px}}
.world.runway-camera .runway-paint{pointer-events:none}

.director small,.runway-reason,.clips-body small{display:block;color:var(--sub);margin-top:5px;overflow-wrap:anywhere}
.movement-rail{position:relative;height:24px;margin:0 6px 4px;background:linear-gradient(transparent 47%,var(--line) 47% 53%,transparent 53%)}
.movement-rail button{position:absolute;transform:translateX(-50%);padding:0;width:9px;height:12px;border:none;border-radius:2px;background:transparent;top:0}
.movement-rail button.inbound{top:12px}
.movement-rail button:after{display:block;content:"";margin:auto;width:3px;height:9px;border-radius:2px;background:var(--amber)}
.movement-rail button.inbound:after{background:var(--mint)}
.movement-rail button:is(:hover,:focus-visible,[aria-current=true]){outline:1px solid var(--ink);z-index:1}
.world.runway-camera :is(.airport-pin,.rings,.towns,.tag,.runway-ends,.leaders,.home){visibility:hidden}
.world.runway-camera .basemap path,.world.runway-camera .runway path{vector-effect:non-scaling-stroke}
.world.runway-camera .runway path:nth-last-child(2){stroke-width:12px}
.world.runway-camera .runway path:last-child{stroke-width:10px}
.world.runway-camera .airframe{transform-origin:0 0}
.runway-inset{position:absolute;top:78px;left:50%;transform:translateX(-50%);display:grid;pointer-events:none;width:min(90%,345px)}
.runway-inset .roll-strip{grid-area:1/1;margin:0;box-shadow:0 3px 10px #0002}
.runway-inset .runway-reason,:host(:is([map-only],[panels-hidden])) .runway-inset{display:none}
@media(max-height:610px){.runway-inset{display:none}}
@media(max-height:620px){.scope-info.compact-follow.airport-replay .timeline{position:static}}
.continuation{font-size:12px;color:var(--amber)}
.compact-follow:has(.continuation){max-height:80%;overflow:auto}
.compact-follow.airport-replay .timeline{position:sticky;top:0;z-index:2;background:var(--surface);padding:4px}
.clips-body select{display:block;max-width:100%;width:100%;margin-top:6px}
.clips-body .roll-strip>svg{max-height:125px}
.roll-strip{background:var(--raised,#102639);border:1px solid var(--line);border-radius:8px;margin:5px 0;padding:5px;color:var(--amber)}
.roll-strip>svg{display:block;max-height:84px;width:100%}
.roll-strip>svg>svg{width:320px;height:64px;max-height:none}
:host([scheme=light]) .roll-plane{fill:#dff5ff}
.roll-plane{transform:translate(32px,43px)}
.roll-shadow{transform:translate(32px,51px)}
.flyby .roll-plane{transform:translate(160px,25px)}
.airframe-preview .roll-plane{transform:none}
.airframe-preview .landing-beam{display:none}
.flyby :is(.suspension,.roll-flap,.roll-spoiler,.landing-beam,.reverse-jet){display:none}
.rotor-strip .roll-plane{transform:translate(160px,32px)}
.rotor-strip .roll-shadow{transform:translate(160px,51px)}
.rotor-strip[data-rotor=out] .roll-plane{transform:translate(100px,43px)}
.rotor-strip[data-rotor=out] .roll-shadow{transform:translate(100px,51px)}
.rotor-strip[data-rotor=in] .roll-plane{transform:translate(220px,43px)}
.rotor-strip[data-rotor=in] .roll-shadow{transform:translate(220px,51px)}
.rotor-strip[data-rotor=out] .rotor-camera{transform:translateX(60px)}
.rotor-strip[data-rotor=in] .rotor-camera{transform:translateX(-60px)}
.ops-visual{display:grid;grid-template-columns:minmax(0,1fr) minmax(130px,1fr);align-items:center;gap:10px}
.ops-visual svg{max-height:325px}
.ops-dist{display:grid;gap:6px}
.ops-dist button{display:grid;grid-template-columns:24px minmax(12px,1fr) 38px;align-items:center;gap:6px;font-size:12px}
.ops-dist meter{width:100%;height:20px;accent-color:var(--mint)}
.ops-hours>div{display:grid;grid-template-columns:repeat(24,minmax(0,1fr));gap:2px}
.ops-hours button{padding:3px 0;font-size:10px;background:var(--raised,#102639);border-radius:4px}
.ops-hours button span{display:flex;align-items:end;justify-content:center;gap:2px;height:34px}
.ops-hours i{width:29%;background:var(--mint)}
.ops-hours i+i{background:var(--amber)}
.conditions-trends{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:6px 0}
.conditions-trends svg{width:100%;max-height:62px}
.spot-calendar{display:grid;gap:7px;margin:12px 0}
.spot-calendar>div{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:3px}
.spot-calendar span{border-radius:4px;background:color-mix(in srgb,var(--mint) var(--heat),var(--raised,#122945));text-align:center;padding:6px 1px;font-size:11px}
.spot-calendar strong{color:var(--mint);font-size:12px}
.gallery-only .discovered article.new-visitor{border-inline-start:3px solid var(--mint)}
.gallery-only .discovered svg{max-height:126px}
@media(max-width:670px){
 .ops-visual{grid-template-columns:1fr}
 .ops-hours>div{grid-template-columns:repeat(12,minmax(0,1fr))}
 .spot-calendar>div{grid-template-columns:repeat(7,minmax(0,1fr))}
}
.weather-play{position:sticky;top:0;background:var(--raised,#122945);z-index:2}
.wx-hud .weather-play{top:36px}
.outlook-body,.wx-hud{overflow-anchor:none}
.display-tools,.restore-tools{position:absolute;left:50%;top:12px;transform:translateX(-50%);z-index:12}
.display-tools button,.restore-tools,.view-menu{border:1px solid var(--line);border-radius:8px;background:var(--surface,#081728);color:var(--ink,#eef7ff);padding:8px;white-space:nowrap}
.display-tools button:is([aria-pressed=true],:hover){color:var(--mint);background:var(--active,#19374a)}
.view-menu{position:absolute;left:50%;transform:translateX(-50%);top:42px;width:min(340px,92vw);padding:12px;display:flex;flex-wrap:wrap;gap:8px;font-size:12px;max-height:70dvh;overflow:auto;box-shadow:0 8px 26px #0006}
.view-menu>div{display:flex;flex-wrap:wrap;gap:4px}
.view-menu section{width:100%}
.view-menu label{display:grid;grid-template-columns:80px 1fr 34px;gap:5px;align-items:center}
.view-menu input{min-width:0;width:100%;accent-color:var(--mint)}
.restore-tools{opacity:.55}
.restore-tools:is(:hover,:focus){opacity:1}
:host(:is(:fullscreen,[wide-map])[panels-hidden]) :is(.wx-hud,.compact-follow),
:host(:is(:fullscreen,[wide-map])[map-only]) .plot>:not(.map,.restore-tools,.replay-mark,.forecast),
:host(:is(:fullscreen,[wide-map])[map-only]) .wx-hud,
:host(:is(:fullscreen,[wide-map])[controls-idle]) :is(.maptools,.zoom,.clear,.display-tools,.range){opacity:0;pointer-events:none;visibility:hidden}
@media(min-width:960px){
 :host(:is(:fullscreen,[wide-map])) .scope .wx-hud{width:var(--wxwidth, min(360px,30vw));max-width:45vw}
 :host(:is(:fullscreen,[wide-map])) .scope .plot .scope-info.compact-follow:is(.airport-replay,:has(.instrument-body)){width:var(--flightwidth,min(420px,33vw));max-width:45vw}
 :host(:is(:fullscreen,[wide-map])) .compact-follow .instrument-body{max-height:min(var(--instruments-height),56dvh)}
}
@media(max-width:959px){.view-menu section{display:none}}
@media(max-width:480px){.display-tools{top:auto;bottom:10px}.view-menu{top:auto;bottom:44px}.display-tools>button{padding:6px 4px;font-size:11px}}

.playlists{padding:5px 0;color:var(--ink)}
.playlists summary{cursor:pointer;font-size:13px;padding:6px;color:var(--mint)}
.playlists label{display:block;margin-block:10px 6px}
.playlists .save-airline{padding:7px 12px;background:var(--raised);color:var(--mint);border:1px solid var(--line);border-radius:8px;font-size:12px}
.playlists .moments:not(:empty){margin-top:8px}
.playlists .moments button{overflow-wrap:anywhere}
.playlists [data-topic]{min-width:min(129px,100%)}
/* The enlarged strip owns a separate band. The map never extends behind it. */
.plot:has(.large-side){--side-h:clamp(90px,21dvh,184px)}
.runway-inset.large-side{position:static;transform:none;display:grid;width:100%;height:var(--side-h);padding:0 6px;box-sizing:border-box}
.large-side .roll-strip{display:grid;grid-template-rows:auto minmax(0,1fr);min-height:0}
.large-side .roll-strip>svg{height:100%;max-height:none}
.large-side small{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
:host(:not(:fullscreen,[wide-map])) .plot:has(.large-side) .zoom{bottom:calc(var(--side-h) + 10px)}
:host(:is(:fullscreen,[wide-map]):not([map-only],[panels-hidden])) .plot:has(.compact-follow):not(:has(.flight-path)):has(.large-side) .map{height:calc(100% - var(--side-h) - 64px)}
:host(:is(:fullscreen,[wide-map])) .large-side{position:absolute;inset:auto auto 58px 0;width:calc(100% - var(--flightwidth,min(420px,33vw)) - 20px)}
@media(max-width:899px) and (min-height:481px),(max-width:609px){
  :host(:is(:fullscreen,[wide-map])) .plot:has(.large-side){--side-h:clamp(66px,13dvh,120px)}
  :host(:is(:fullscreen,[wide-map])) .large-side{width:100%;bottom:46%}
  :host(:is(:fullscreen,[wide-map]):not([map-only],[panels-hidden])) .plot:has(.compact-follow):not(:has(.flight-path)):has(.large-side) .map{height:calc(54% - var(--side-h) - 60px)}
}
:host(:is([map-only],[panels-hidden])) .runway-inset.large-side{display:none}
.type-edit{color:var(--mint);padding:6px 10px;border:1px solid var(--line);border-radius:8px;font-size:12px;margin:5px}
.edit-type input{display:block;padding:9px;background:var(--raised);color:var(--ink);border:1px solid var(--line);border-radius:8px;width:100%;box-sizing:border-box}
.director-box .director-flight{font-weight:650;color:var(--ink,#e1efff)}
.director-box [data-action=airport-tv]{border:1px solid var(--line);padding:1px 5px;border-radius:4px}
:host([airport-tv]) .plot>:is(.maptools,.zoom,.range,.display-tools,.clear,.forecast,.layers),:host([airport-tv]) .wx-hud{display:none}
:host([airport-tv]) .plot .director-box{top:14px;left:12px;max-width:min(92%,460px);border-left:3px solid var(--mint);box-shadow:0 4px 18px #0003}
:host([airport-tv]) .director-box small{font-size:clamp(11px,1.2vw,15px)}
.director-box{position:absolute;top:56px;left:12px;max-width:min(340px,90%);background:var(--surface,#091a2bee);border:1px solid var(--line);border-radius:8px;padding:3px 6px}
.director-box button{color:var(--mint);font-size:12px;padding:4px 6px}
.director-box small{display:block;font-size:11px;color:var(--sub);max-width:100%;padding:0 4px 4px;overflow-wrap:anywhere}
.quiet-reel:not(.tv-stage){width:min(290px,80vw)}
.quiet-reel .runway-reason{display:none}
.plot:has(.director-box)+.wx-hud{top:var(--director-bottom,155px)}
.plot:has(.director-box) .forecast{top:var(--director-bottom,155px)}
.plot:has(.director-box):has(.forecast)+.wx-hud{top:calc(var(--director-bottom,155px) + 34px)}

@container(max-width:580px){.director-box{top:47px;max-width:88%}.director-box small{font-size:10px}.director-box button{font-size:11px}}

.roll-strip:not(.auto-cut):has(.end-scene)>svg:first-of-type{display:none!important}
.plot:has(.cinema-only) :is(.map,.radar-inset,.zoom,.replay-mark){visibility:hidden}
.plot:has(.cinema-only) .runway-inset.large-side.cinema-only{position:absolute;top:8%;bottom:auto;left:0;height:77%;background:var(--surface,#091626);padding:6px;border-radius:12px}
@media(max-width:899px){
  .plot:has(.cinema-only) .runway-inset.large-side.cinema-only{top:5%;height:42%}
}
.movement-search{box-sizing:border-box;width:100%;font:inherit;padding:9px;border-radius:7px;color:var(--ink);background:var(--raised);border:1px solid var(--line)}
.day-board{display:grid;gap:5px;margin:10px 0;background:var(--raised,#112739);border-radius:10px;padding:12px;font-size:13px}
.day-board .case-review{display:grid;gap:4px;width:100%;text-align:left;white-space:normal;height:auto;padding:9px;margin:5px 0}
.day-board .case-review span{overflow-wrap:anywhere}
.op-hours{display:flex;gap:5px;flex-wrap:wrap;margin:6px 0}
.day-board strong,.day-board b{color:var(--mint)}
.day-board .rwy-grid{display:grid;grid-template-columns:32px repeat(24,minmax(0,1fr));gap:1px;align-items:center;font:11px ui-monospace,monospace}
.day-board .rwy-grid button{border:0;padding:0;min-width:0;width:100%;height:26px;min-height:0;background:var(--mint);opacity:var(--intensity);border-radius:2px}
.day-board .rwy-grid button:is(:focus,:hover,[aria-pressed=true]){background:var(--amber);opacity:1}
.tv-caption{display:flex;align-items:center;flex-wrap:wrap;gap:4px 14px;padding:6px 10px;border-left:6px solid var(--stripe);background:var(--raised,#112739);color:var(--ink,#ebf7ff);font-size:clamp(12px,1.2vw,20px);overflow-wrap:anywhere}
.tv-caption b{background:var(--tail);color:white;letter-spacing:.04em;border-radius:4px;padding:3px 8px;text-shadow:0 1px 3px #0009}
.tv-caption strong{color:var(--amber);font-size:.9em;margin-left:auto}
.tv-stage{position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:3;width:min(92vw,146dvh,1550px);border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--surface,#091626);box-shadow:0 8px 30px #0006;pointer-events:none}
:host([airport-tv]) .tv-stage .roll-strip{width:100%;box-sizing:border-box;margin:0;border:0;padding:0;background:var(--surface,#091626)}
:host([airport-tv]) .tv-stage .roll-strip>svg{width:100%;max-height:none;height:auto;display:block}
:host([airport-tv]) .tv-stage .roll-strip small{padding:4px 10px}
.tv-stage .runway-reason,.tv-inbound:empty{display:none}
@media(max-width:760px),(max-height:560px){.director-box .inset-label{display:none}}
.tv-inbound{color:var(--mint);font-variant-numeric:tabular-nums}
.tv-stage .auto-cut{position:relative;display:grid;grid-template-columns:100%}
.tv-stage .auto-cut>svg{grid-area:2 / 1}
:host([airport-tv]) .tv-info [data-tv-clock]{font:600 clamp(14px,1.5vw,24px) ui-monospace,monospace;letter-spacing:.05em}
:host([airport-tv]) .director-box .director-flight{font-weight:650;color:var(--ink,#edf6ff)}
@media(max-width:760px){
  .tv-caption strong{margin:0}
  .tv-stage .tv-caption{gap:3px 7px;font-size:11px}
}
@media(max-height:560px) and (min-aspect-ratio:4/3){
  :host([airport-tv]) .plot .director-box{max-width:39%;left:5px;top:5px;max-height:94%}
  .tv-stage .tv-caption{font-size:10px;gap:2px 6px}
}
.tv-player{display:flex;align-items:center;flex-wrap:wrap;gap:3px;font-size:12px;font-variant-numeric:tabular-nums;color:var(--amber)}
.tv-player output{white-space:nowrap}
.tv-player input{flex:1 0 100%;height:18px;margin:0;accent-color:var(--mint);min-width:0}
.tv-player button{border:1px solid var(--line);border-radius:5px}
.tv-transport{display:flex;align-items:center;gap:3px;flex-wrap:wrap;color:var(--sub);font-size:11px}
.tv-transport button{border:1px solid var(--line);border-radius:5px}
.tv-transport button:disabled{opacity:.48}
:host([airport-tv]) .tv-stage{bottom:36px}
:host([airport-tv]) .tv-crawl{display:block;position:fixed;inset:auto 0 0;width:100%;height:32px;box-sizing:border-box;line-height:31px;padding:0 12px;background:var(--surface,#091626);color:var(--ink,#def);border-top:1px solid var(--line);font-size:clamp(13px,1.1vw,21px);z-index:6}
:host([airport-tv]) .tv-intermission b{font-size:1.18em;padding-block:7px}
@media(prefers-reduced-motion:no-preference){
 .director-box:has(.tv-intermission)>small,.tv-intermission b{animation:tv-reveal .75s ease-out both}
 .tv-intermission b{animation-delay:.35s}
 .cockpit-panel .bank-reference,.cockpit-panel .pitch-reference{transition:transform .14s linear}
}
@keyframes tv-reveal{from{opacity:0;transform:translateY(9px)}}
@media(min-width:761px) and (min-height:561px){
 :host([airport-tv]) .tv-caption{font-size:clamp(16px,1.45vw,26px)}
 :host([airport-tv]) .tv-caption b{font-size:1.12em}
}
.tv-crawl{overflow:hidden;min-width:0;max-width:100%;font-variant-numeric:tabular-nums}
.tv-ribbon{display:inline-flex;white-space:pre;animation:tv-crawl 38s linear infinite}
.tv-ribbon>span{min-width:100vw;box-sizing:border-box;padding-right:48px}
@keyframes tv-crawl{to{transform:translateX(-50%)}}
:host([airport-tv]) .tv-crawl:is(:hover,:focus-within){overflow:auto}
.tv-crawl:is(:hover,:focus-within) .tv-ribbon{animation:none}
.tv-crawl:is(:hover,:focus-within) [data-tv-copy]{display:none}
@media(prefers-reduced-motion:reduce){
 .tv-ribbon{animation:none}
 [data-tv-copy]{display:none}
 :host([airport-tv]) .tv-crawl{overflow:auto}
}
.tv-info{display:grid;grid-template-columns:minmax(0,1fr);min-width:0;gap:3px;flex:1 0 100%;color:var(--ink,#e1efff);font-size:clamp(11px,1.1vw,15px);border-top:1px solid var(--line);padding-top:5px;overflow-wrap:anywhere}
.tv-board{font:600 1em ui-monospace,monospace;color:var(--mint);letter-spacing:.03em}
.tv-board:empty{display:none}
/* Reserve separate rectangles for the programme, radar and director.
   Fixed scene height includes the caption, independent of the SVG ratio. */
:host([airport-tv]) .plot:has(.tv-stage){
  --show-height:40dvh;--board-width:min(40vw,460px);--board-height:calc(100dvh - var(--show-height) - 52px)
}
:host([airport-tv]) .plot:has([data-broadcast="Radar focus"] .tv-stage){--show-height:31dvh}
:host([airport-tv]) .plot:has([data-broadcast="Runway focus"] .tv-stage){--show-height:49dvh}
:host([airport-tv]) .plot:has(.tv-stage) .director-box{
  box-sizing:border-box;top:7px;left:8px;max-width:none;width:var(--board-width);max-height:var(--board-height)
}
:host([airport-tv]) .plot:has(.tv-stage) .map.map{
  position:absolute;top:7px;left:calc(var(--board-width) + 16px);width:calc(100% - var(--board-width) - 22px);
  height:var(--board-height);margin:0
}
:host([airport-tv]) .director-box .tv-stage{
  display:flex;flex-direction:column;box-sizing:border-box;left:1vw;right:auto;width:98vw;transform:none;height:var(--show-height)
}
:host([airport-tv]) .director-box .tv-stage .roll-strip{
  display:grid;grid-template-columns:100%;grid-template-rows:auto minmax(0,1fr);min-height:0;flex:1
}
:host([airport-tv]) .director-box .tv-stage .roll-strip>svg{height:100%;grid-area:2/1;min-height:0}
@media(min-width:761px) and (min-height:561px){
  :host([airport-tv]) .plot:has([data-broadcast=Cinema] .tv-stage){
    --board-width:calc(100vw - min(31vw,27dvh) - 28px);--show-height:calc(68dvh - 38px)
  }
  :host([airport-tv]) .plot:has([data-broadcast=Cinema] .tv-stage) .map.map{
    border:1px solid var(--line);border-radius:12px;background:var(--surface,#091626)
  }
  [data-broadcast=Cinema]:has(.tv-stage) .tv-info{grid-template-columns:auto 1fr 1fr;gap:4px 16px}
  [data-broadcast=Cinema]:has(.tv-stage) :is([data-tv-next],[data-tv-recent]){display:none}
}
@media(max-width:620px) and (min-height:561px){
  :host([airport-tv]) .tv-queue{display:none}
  :host([airport-tv]) .plot:has(.tv-stage){--board-width:calc(100vw - 16px);--board-height:25dvh}
  :host([airport-tv]) .plot:has(.tv-stage) .map.map{
    left:0;width:100%;top:26dvh;height:calc(74dvh - var(--show-height) - 40px)
  }
  :host([airport-tv]) .plot:has([data-broadcast="Runway focus"] .tv-stage){--show-height:42dvh}
}
@media(max-height:560px){
  :host([airport-tv]) .plot:has(.tv-stage){--board-height:calc(100dvh - 48px)}
  :host([airport-tv]) .plot:has(.tv-stage) .map.map{height:calc(var(--board-height) - var(--show-height) - 6px)}
  :host([airport-tv]) .director-box .tv-stage{left:auto;right:4px;width:calc(100vw - var(--board-width) - 20px)}
  :host([airport-tv]) .tv-stage .tv-caption{font-size:10px;gap:1px 5px;padding:2px}
  :host([airport-tv]) .tv-stage .roll-strip small{font-size:10px;padding:1px}
}
.tv-info b{color:var(--sky)}
.tv-info div{white-space:pre-line;font-variant-numeric:tabular-nums;line-height:1.4}
.tv-info span{color:var(--mint)}
:host([airport-tv]) .plot .director-box{max-height:calc(100% - 86px);overflow:auto;overscroll-behavior:contain}
.early-clock,.estimated-motion{color:var(--amber);font-variant-numeric:tabular-nums}
.estimated-motion:empty{display:none}
:host([flight-deck]) .scope .plot .compact-follow{font-size:15px;border-top:3px solid var(--mint)}
:host([flight-deck]) .scope .plot .cockpit-panel{display:block;overflow-y:auto;scrollbar-gutter:stable;text-align:left}
:host([flight-deck]) .scope .plot .cockpit-panel .instrument-body{max-height:none;overflow:visible;overscroll-behavior:auto}
:host([flight-deck]) .scope .plot .cockpit-panel .timeline{position:static;background:none;padding:3px 0}
.deck-head{position:sticky;top:0;z-index:4;background:var(--surface,#091626);box-shadow:0 4px 8px #0002,0 -12px 0 var(--surface,#091626);border-bottom:1px solid var(--line);padding-bottom:4px;margin-bottom:7px}
.deck-head .follow-heading{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.deck-head .move-panel{position:static;max-height:none;margin:0;border:1px solid var(--line)}
.landing-phases{display:grid;grid-template-columns:1.2fr .8fr 1.45fr 1fr;width:100%;gap:4px;margin:4px auto;font-size:11px}
.landing-phases span{min-width:0;text-align:center;background:var(--raised);padding:4px 0;border-bottom:2px solid var(--line)}
.landing-phases [aria-current=true]{color:var(--mint);border-color:currentColor}
.director-dialog .clip-filters{position:sticky;bottom:0;z-index:2;background:var(--surface,#091626);padding:8px 0;border-top:1px solid var(--line)}
.director-dialog .watch{width:100%}
:host([flight-deck]) .scope .plot:has(.landing-screen){--film:clamp(80px,24dvh,240px)}
:host([flight-deck]:is(:fullscreen,[wide-map])) .scope .plot:has(.compact-follow):has(.landing-screen):not(:has(.flight-path)) .map{height:calc(100% - var(--film) - 68px)}
.plot .roll-strip.landing-screen{height:var(--film);box-sizing:border-box;display:flex;flex-direction:column;margin:0}
.plot .roll-strip.landing-screen>svg{min-height:0;flex:1}
.plot .landing-screen .runway-reason{display:none}
.landing-screen{position:absolute;left:12px;width:calc(100% - var(--flightwidth,45vw) - 44px);bottom:60px;pointer-events:none;z-index:2}
.plot .landing-screen svg{width:100%;max-height:38dvh}
@media(min-width:760px) and (min-aspect-ratio:3/2){
  :host(:is(:fullscreen,[wide-map])[flight-deck]) .scope .plot:has(.flight-path){grid-template-columns:minmax(0,1fr) min(var(--flightwidth,540px),45vw)}
  :host(:is(:fullscreen,[wide-map])[flight-deck]) .scope .plot:has(.flight-path) .scope-info.compact-follow.cockpit-panel{width:100%;min-width:0;max-width:100%;box-sizing:border-box}
}
@media(max-width:759px),(max-aspect-ratio:1/1){
  .landing-screen{width:92%;top:auto;bottom:46dvh}
  :host([flight-deck]) .scope .plot:has(.landing-screen){--film:clamp(62px,14dvh,135px)}
  :host([flight-deck]:is(:fullscreen,[wide-map])) .scope .plot:has(.compact-follow):has(.landing-screen):not(:has(.flight-path)) .map{height:calc(54% - var(--film) - 58px)}
  .landing-screen .runway-reason,.plot:has(.landing-screen) .forecast{display:none}
}
@media(prefers-reduced-motion:no-preference){
  .cockpit-panel :is(.pitch-reference,.bank-reference,.deck-vsi){transition:transform .12s linear}
}
.cockpit-panel.minimal-deck :is(.deck-tools,.deck-time,.timeline,.instrument-body>details,.deck-estimate){display:none}
.cockpit-panel .horizon-dial{transform:translate(46px,41px) scale(1.39) translate(-46px,-41px)}
.deck-mode{background:var(--raised);border-radius:6px;padding:4px 7px;color:var(--mint)}
.deck-head .instrument-toggle{margin:0 0 0 auto}
.deck-time,.deck-tools{display:flex;justify-content:space-between;gap:3px 6px;flex-wrap:wrap;font-size:12px;color:var(--sky)}
.deck-estimate:not([hidden]){display:grid;grid-template-columns:1fr 1fr;gap:3px 12px;text-align:left;padding:5px 10px;border:1px solid var(--line);border-radius:8px;color:var(--amber);font-variant-numeric:tabular-nums}
.deck-estimate span{grid-column:1/-1;font-size:11px}
.deck-estimate i{height:3px;border-radius:2px;background:currentColor;display:block}
.deck-estimate:not([hidden])~[data-flight-estimate]{display:none}
.deck-path{padding:6px;background:var(--raised,#112739);border-radius:8px}
.deck-path svg{display:block;width:100%;max-height:90px}
.landing-basis{display:block;color:var(--amber);line-height:1.45}
@media(prefers-reduced-motion:no-preference){.deck-estimate i{transition:width .95s linear}}
.cockpit-panel .flight-guidance svg{margin:0 auto}
@media(max-width:899px),(max-height:540px){
  :host([flight-deck]) .scope .plot .cockpit-panel .play-options{flex-wrap:nowrap;justify-content:safe center;overflow-x:auto;gap:3px}
  :host([flight-deck]) .cockpit-panel .play-options button{flex:none;min-width:21px;white-space:nowrap;padding:5px 3px;font-size:11px}
  :host([flight-deck]) .cockpit-panel .instrument-toggle[data-action=cockpit]{padding:4px;font-size:11px}
  :host([flight-deck]) .deck-head .follow-heading{gap:3px}
  :host([flight-deck]) .deck-head .timeline{margin-top:2px}
  :host([flight-deck]) .deck-head{font-size:11px}
  :host([flight-deck]) .deck-head .timeline>small{display:none}
}
:host([flight-deck]) .compact-follow .flight-guidance svg{max-height:145px}
:host([flight-deck]) .compact-follow .flight-strip{display:flex;justify-content:space-between;gap:4px 12px;font-size:clamp(12px,1.25vw,16px)}
:host([flight-deck]) .compact-follow .flight-strip span{min-width:max-content}

@media(min-width:900px){
  :host([flight-deck]) .scope .plot{--flightwidth:min(540px,43vw)}
  :host([flight-deck]) .scope .plot .scope-info.compact-follow{height:calc(100dvh - 128px);text-align:left}
}
.flight-guidance{margin:8px 0;padding:8px;background:var(--raised);color:var(--ink);border-radius:9px;font-size:12px;text-align:left}
.flight-guidance svg{display:block;width:100%;max-height:96px;margin:5px auto;font:600 10px system-ui;text-anchor:middle}
.cockpit-panel .flight-guidance svg{max-height:148px}
.flight-guidance [data-deck-motion][hidden]{display:none}
.deck-path [role=button]{cursor:pointer}
.deck-path [role=button]:is(:focus,:hover){fill:var(--amber)}
.mini-controls{display:flex;gap:8px;justify-content:end}
.mini-controls button{color:var(--mint);padding:3px}
:host([flight-deck]) .scope .plot .compact-follow.minimal-deck{display:flex;flex-direction:column;box-sizing:border-box;height:min(72dvh,640px)}
:host([flight-deck]) .plot .minimal-deck .instrument-body{min-height:0;display:flex;flex-direction:column;gap:1px;flex:1}
.minimal-deck .flight-guidance{min-height:0;display:flex;flex-direction:column;margin:0;flex:1;padding:2px}
.minimal-deck .flight-guidance svg{min-height:0;flex:1}
.minimal-deck .flight-guidance :is(.path-guide,small:not([data-deck-motion])){display:none}
.minimal-deck .flight-guidance [data-deck-motion]{order:-1}
@media(max-height:740px),(max-width:899px){
  .minimal-deck .instrument-body>small:not([data-landing-status]),:host([flight-deck]) .minimal-deck.compact-follow .flight-strip{display:none}
  .minimal-deck .landing-phases{font-size:clamp(9px,2.6vw,11px);margin:0;gap:5px}
  .minimal-deck [data-landing-status]{font-size:10px}
  .minimal-deck .deck-head{margin-bottom:1px}
  .minimal-deck .flight-guidance svg{max-height:100px}
}
@media(max-height:530px){
  .minimal-deck [data-landing-status]{display:none}
  .minimal-deck .flight-guidance [data-deck-motion]{font-size:10px}
}
.flight-guidance .flight-scales{font:600 9px ui-monospace,monospace;letter-spacing:0}
.flight-strip span{min-width:0}
.landing-confidence{color:var(--mint)}
.flight-guidance small{display:block;line-height:1.45}
.path-guide>div{height:6px;position:relative;border-radius:4px;background:linear-gradient(to right,var(--line) 49.5%,var(--sub) 49.5% 50.5%,var(--line) 50.5%);margin:6px 3px}
.path-guide i{position:absolute;top:-2px;height:10px;width:4px;margin-left:-2px;background:var(--mint);border-radius:3px}
.gauges{padding:7px 0;margin:6px 0;border-block:1px solid var(--line);text-align:left}
.gauges>div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));text-align:center;gap:4px;margin:6px 0}
.gauges svg{display:block;width:min(100%,75px);margin:auto}
.gauges b,.gauges small{display:block;font-size:11px;margin:1px 0;overflow-wrap:anywhere}
.gauges progress{display:block;accent-color:var(--mint);width:100%;height:8px;margin:6px 0}
.move-panel{display:block;align-self:flex-start;padding:4px 8px;cursor:move;touch-action:none;color:var(--sub);font-size:11px;border-radius:6px;background:var(--raised)}
.world.runway-camera rect[fill="url(#lattice)"]{display:none}
@media(min-width:900px),(max-height:480px) and (min-width:610px){
  .scope-info.compact-follow:not(.airport-replay){left:auto;right:14px;transform:none;bottom:62px;width:min(350px,31%)}
  :host(:is(:fullscreen,[wide-map]):not([map-only],[panels-hidden])) .plot:has(.compact-follow):not(:has(.flight-path)) .map{width:calc(100% - var(--flightwidth,min(420px,33vw)) - 20px)}
}
@media(max-width:899px) and (min-height:481px),(max-width:609px){
  :host(:is(:fullscreen,[wide-map])) .scope-info.compact-follow{max-height:calc(46dvh - 56px);max-width:94%}
  :host(:is(:fullscreen,[wide-map]):not([map-only],[panels-hidden])) .plot:has(.compact-follow):not(:has(.flight-path)) .map{height:calc(54% - 54px);margin-top:0;position:relative;top:54px}
  .runway-inset{top:74px;width:min(66%,290px)}
}
@media(max-width:450px){.range{max-width:calc(100% - 190px)}.director-box{top:48px;font-size:10px}}

/* Aircraft catalogue and shared TV graphics */
.guide-tabs{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 12px 0}
.guide-tabs button,.guide-log button{border:1px solid var(--line);border-radius:8px;color:var(--ink);padding:7px;font-size:13px}
.guide-tabs button[aria-pressed=true],.guide-list .spotted-type{color:var(--mint);background:var(--tint)}
.guide-list .spotted-type::after{content:" ✓";color:var(--mint)}
.guide-tabs span{font-size:12px;color:var(--sub);margin-left:auto}
.guide-log{margin:10px 0;font-size:13px;line-height:1.45;overflow-wrap:anywhere}
.guide-log:not(:empty){border-top:1px solid var(--line);padding-top:9px}
.enlarged .guide-tabs{display:none}
.guide-body .enlarge,.guide-body .enlarge:hover{background:radial-gradient(ellipse at 50% 55%,#9cb2bc,#597380)}
.guide-window:not([hidden]){width:min(95%,82dvh);margin:8px auto 23px}
.guide-body .guide-cutout{filter:drop-shadow(0 4px 4px #06152266)}
.guide-facts{display:flex;flex-wrap:wrap;gap:6px 14px;color:var(--sub);font-size:13px;margin:8px 0}
.model-thumb{width:78px;height:32px;vertical-align:middle;flex:none;overflow:hidden;border-radius:5px;background:#688290}
.guide-list .model-thumb{display:block;width:100%;height:55px;margin:0 0 5px}
.film-model:not(.decoded),.film-classic:has(+.film-model.decoded){opacity:0}
.film-cutout{pointer-events:none}
.tv-stage .roll-strip{background:#203343}
.roll-strip:has(.night-lights) .film-model .film-cutout{filter:brightness(.79) saturate(.8)}
.roll-strip:has(.night-lights) .model-strobe{filter:drop-shadow(0 0 1.1px white)}
.roll-strip:has(.night-lights) .model-light{fill:#fff6c6}
.director-box[data-clean=true] .roll-strip>svg{background:linear-gradient(#c9d9e7 55%,#274940 55%)}
.director-box[data-clean=true] .roll-strip:has(.night-lights)>svg{background:linear-gradient(#081426 55%,#274940 55%)}
:host([airport-tv]) .plot .director-box button{min-height:28px;padding:4px 7px;font-size:clamp(12px,.9vw,16px);line-height:1.25}
:host([airport-tv]) .plot .tv-transport{gap:5px}
:host([airport-tv]) .director-box[data-clean=true] > :not(.tv-stage,[data-action=tv-clean],[data-action=airport-tv]){display:none}
:host([airport-tv]) .plot:has([data-clean=true]) .map.map{visibility:hidden}
:host([airport-tv]) .plot .director-box[data-clean=true]{max-height:none;height:auto;width:auto;max-width:95vw}
:host([airport-tv]) .plot .director-box[data-clean=true] .tv-stage{inset:54px 1vw 6px;width:98vw;height:calc(100dvh - 60px)}
:host([airport-tv]):has([data-clean=true]) .tv-crawl{display:none}
@media(min-width:761px) and (min-height:561px){
  :host([airport-tv]) .plot:has([data-broadcast=Cinema] .tv-stage){--board-width:calc(100vw - min(33vw,31dvh) - 28px);--show-height:calc(72dvh - 38px)}
  [data-broadcast=Cinema] .tv-registration{font-size:23px}
  [data-broadcast=Cinema] .tv-info{font-size:13px}
  [data-broadcast=Cinema] .tv-queue{display:none}
}
@media(max-width:620px),(max-height:560px){
  .tv-caption .model-thumb{width:52px;height:23px}
  :host([airport-tv]) .plot .director-box button{min-height:25px;font-size:12px;padding:3px}
}
@media(prefers-reduced-motion:no-preference){
  .tv-stage .tv-caption{animation:caption-entry .32s ease-out both}
  @keyframes caption-entry{from{opacity:.78;transform:translateY(3px)}}
}

.album-bar:not([hidden]){display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;padding:6px 12px;font-size:12px}
.album-bar button,.compare select{padding:7px;color:var(--ink);border:1px solid var(--line);background:var(--surface);border-radius:7px;max-width:100%}
.album-bar small,.visit-stamp small{display:block;color:var(--sub);font-size:12px}
.guide-list.album{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(122px,100%),1fr));gap:6px;align-content:start}
.guide-list.album button{border:1px solid var(--line);border-radius:9px;padding:6px;min-height:104px;font-size:12px;overflow-wrap:anywhere}
.album button:not(.spotted-type) .model-thumb{filter:grayscale(1);opacity:.45}
.album button:not(:has(svg))::before{content:'';display:block;height:60px}
.guide-list.album button[aria-pressed=true]{border:2px solid var(--mint)}
.compare,.visit-stamp{padding:8px 0;border-top:1px solid var(--line);font-size:13px}
.compare summary{cursor:pointer;color:var(--mint);padding:5px 0}
.compare section .model-thumb{width:100%;height:auto;display:block;max-height:none}
@media(max-height:580px){.catalogue[open]{overflow:auto}.catalogue .guide-body{min-height:280px}}


.list-photo{position:relative;display:inline-grid;place-items:center;vertical-align:middle;width:56px;height:33px;background:#607989;border-radius:6px;overflow:hidden;color:#fff}
.list-photo>span{position:absolute;width:94%;overflow:hidden}
.list-photo img{position:absolute;max-width:none;height:auto;background:#607989}
.traffic .badge:has(.list-photo),.traffic .list-photo{width:36px;height:30px}
.record .list-photo,.scene-play .list-photo,.star-item>.list-photo{float:left;margin:2px 7px 3px 0}
.airframe-icon:has(.model-thumb){width:126px}
.airframe-icon .model-thumb{width:120px;height:48px}
.tracker>.model-thumb,.instrument-body>.model-thumb{display:block;float:right;width:clamp(90px,28%,156px);height:46px;margin:3px 0 4px 6px}
.instrument-body>.model-thumb{width:155px;height:55px}
.tracker .track-meta,.instrument-body>.flight-strip{clear:both}
@media(max-width:550px){.record .list-photo,.scene-play .list-photo{float:none;display:block}.instrument-body>.model-thumb{width:100px}}


:host([airport-tv]) .director-box .tv-player button,:host([airport-tv]) .director-box .tv-transport button{min-width:40px;font-variant-numeric:tabular-nums}
:host([airport-tv]) .director-box [data-action=tv-pause]{min-width:68px}
:host([airport-tv]) .director-box [data-tv-elapsed]{font-variant-numeric:tabular-nums}
:host([airport-tv]) .director-box .tv-queue{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;min-height:2.55em;overflow:hidden}
:host([airport-tv]) .plot .director-box[data-theatre=true]{top:7px;left:8px;width:calc(100vw - 16px);max-height:26dvh;display:flex;flex-wrap:wrap;align-items:center;gap:4px;overflow:auto}
:host([airport-tv]) .director-box[data-theatre=true]>:is(.tv-info,.tv-queue,small,.director-flight){display:none}
:host([airport-tv]) .plot .director-box[data-theatre=true] .tv-stage{inset:auto 0 0;transform:none;width:100vw;height:calc(100dvh - var(--director-bottom,24dvh));border-radius:0}
:host([airport-tv]) .plot:has([data-theatre=true]) .map.map{
 position:fixed;z-index:16;pointer-events:none;inset:auto 1.2vw 1.4dvh auto;width:clamp(112px,18vw,280px);height:clamp(85px,21dvh,220px);
 background:#071929ed;border:1px solid #7098ad;border-radius:12px;box-shadow:0 3px 16px #0006}
:host([airport-tv]):has([data-theatre=true]) .tv-crawl{display:none}
:host([airport-tv]) .director-box[data-theatre=true] .tv-player{flex:1 1 340px;min-width:0}
:host([airport-tv]) .director-box[data-theatre=true] .tv-transport{flex:0 1 auto}
:host([airport-tv]) .director-box[data-theatre=true] .director-status{max-width:42vw;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}


:host([airport-tv]) .director-box:is([data-theatre=true],[data-broadcast=Cinema]) .tv-stage .roll-strip>svg{
 background:linear-gradient(#8bb5d2 0%,#c4dce5 48%,#274554 49%,#192e3b 100%)}
:host([airport-tv]) .director-box:is([data-theatre=true],[data-broadcast=Cinema]) .tv-stage .roll-strip:has(.night-lights)>svg{
 background:linear-gradient(#060e20 0%,#14243e 48%,#274554 49%,#0d1829 100%)}

`;
