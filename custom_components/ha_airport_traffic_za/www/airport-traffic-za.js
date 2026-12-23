import { journeyStage } from "./journey.js";
import { tickBroadcast } from "./broadcast.js";
// HA Airport Traffic ZA · renderer and state shared by all dashboard sizes.
import { identify, editType } from "./identification.js";
import { muteReplay } from "./cinema.js";
import { tvTrack, stepTV, tvControl, tickTransport, cycleLayout, inspectAircraft, directLive, toggleDirector, directorSettings, directorBadge, animateDirector } from "./live-director.js";
import { openClips, directorAction, seekClip } from "./director.js";
import { prepareLanding } from "./landing.js";
import { finalLeg, animateContinuation } from "./airport-motion.js";
import { ageLabel, changes, displayName } from "./aircraft.js";
import { basemap, grid, targets, runwayActivity } from "./scope.js";
import { fullscreen, navigation, positionPanel, resetView, scrollPositions } from "./navigation.js";
import {
  showHistory, settleCamera, updateEstimate, rememberFlight, downloadTrack, animateReplay, airportTrails, exitMarker, switchReplay, compactFollow, miniPanel, followPanel, followTrail, pathOverview, predictionNote, projectionSeconds, replayAction, seekChart,
  replayFrame, sampleLabel, setZoom, startFollow, stopFollow, tickFollow, tickReplay, timeline, updateFollow,
} from "./follow.js";
import { radarAge, searchFlights, categories, classify, palette } from "./tracking.js";
import {
  esc,
  clock,
  num,
  icon,
  jet,
  empty,
  details, profileVisits,
  scopeInfo,
  waiting,
  lastPosition,
  trafficRow,
  liveBoard,
  schedule,
  timetable,
} from "./ui.js";
import { applyAppearance, appearanceFields, divider, bindDividers } from "./editor.js";
import { styles } from "./styles.js";
import { openWatches } from "./alerts.js";
import { cardOptions, firstAirport, isAirport } from "./editor.js";
import { syncHeading, airportPicker, awayBar, chooseAirport, previewMessage, refreshPreview } from "./airports.js";
import { favourite, openFavourites, starButton } from "./favourites.js";
import { toolbar, openLibrary } from "./library.js";
import { sockLocation, weatherAge, loadWeather, saveWeather, weatherPreset, openWeather, station, stationBadge, weatherDetails, weatherLayers } from "./weather.js";
import { drawRain, rainControls, tickRain } from "./rain.js";
import { current as modelFrame, forecastPanel, windFrame, modelEnabled, localWind } from "./forecast.js";
import { drawField, stopWind } from "./wind.js";
import { cloudTransition, avoidWeatherPanel, modelAction, syncModel, tickModel, modelLegend, modelMap, refreshModel } from "./model.js";
const mark = new URL("icon.png", import.meta.url).href;
const cardVersion = new URL(".", import.meta.url).pathname.split("/").at(-2);


// A previously open dashboard can keep its old custom element through an HA restart.
// On the dedicated page only, allow one idle refresh per newer version and tab.
function upgradeNotice(card,version) {
  if (!version || version===cardVersion) {
    card.upgradeDue=null;
    card.pendingUpgrade=false;
    card.checkedUpgrade=null;
    return "";
  }
  const key="airport-upgrade:"+version;
  if ((card.checkedUpgrade!==version || card.retryUpgrade) && card.isConnected && /^\/airport-traffic(?:\/\d+)?\/?$/.test(location.pathname)
      && /^\d+\.\d+\.\d+$/.test(version) && version.localeCompare(cardVersion,"en",{numeric:true})>0) {
    card.checkedUpgrade=version;
    card.retryUpgrade=false;
    card.pendingUpgrade=false;
    try {
      card.pendingUpgrade=!sessionStorage.getItem(key);
      if (card.pendingUpgrade && !document.hidden && !card.session && !card.director && !card.layers &&
          !card.preview && !card.query && !card.shadowRoot.activeElement && !location.search) {
        card.upgradeDue=Date.now()+10000;
      }
    } catch { /* Keep manual reload when storage is restricted. */ }
  }
  return `<div class="version-notice" role="status">
    <span>Dashboard ${esc(cardVersion)} · Integration ${esc(version)}
      <small data-upgrade>${card.upgradeDue?"Reloading in 10 seconds unless you interact.":"Reload to use the installed version."}</small></span>
    <button data-action="reload">Reload dashboard</button>
  </div>`;
}

class AirportTrafficZA extends HTMLElement {
  static getConfigElement() {
    return document.createElement("airport-traffic-za-editor");
  }
  static getStubConfig(hass, entities) {
    const entity = firstAirport(hass, entities);
    return entity ? { entity } : {};
  }
  constructor() {
    super();
    this.rate = 1;
    this.cancelUpgrade=()=>{
      this.lastInteraction=Date.now();
      this.reconnectDue=null;
      if (!this.upgradeDue) return;
      this.upgradeDue=null;
      const hint=this.shadowRoot.querySelector("[data-upgrade]");
      if (hint) hint.textContent="Reload to use the installed version.";
    };
    this.resumeUpgrade=()=>{
      if (document.hidden || !this.checkedUpgrade || this.checkedUpgrade===cardVersion ||
          this.session || this.director || this.layers || this.preview || this.query ||
          this.matches(":fullscreen,[wide-map]") || this.shadowRoot.querySelector("dialog[open]")) return;
      this.retryUpgrade=true;
      this.render();
    };
    this.motion=matchMedia("(prefers-reduced-motion: reduce)");
    this.motionChanged=()=>{ if (this.data) this.render(); };
    this.smooth = false;
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${styles}</style><ha-card></ha-card>`;
    this.shell = this.shadowRoot.querySelector("ha-card");
    this.labelObserver = new ResizeObserver(() => avoidWeatherPanel(this.shadowRoot));
    this.visibility = new IntersectionObserver(([entry]) => {
      const resume=this.offscreen && entry.isIntersecting;
      this.offscreen = !entry.isIntersecting;
      if (resume && this.data && (this.options.particles || this.options.streamlines)) this.render();
      refreshPreview(this);
    });
    this.shadowRoot.addEventListener("load",({target})=>{
      if (target.matches?.(".film-cutout")) target.closest(".film-model")?.classList.add("decoded");
    },true);
    this.shadowRoot.addEventListener("error", ({ target }) => {
      if (target.matches("header img")) {
        this.missingIcon = true;
        target.outerHTML = icon("radar", 42);
      } else if (target.matches(".map image") && !this.missingTerrain) {
        this.missingTerrain = true;
        this.mapKey = null;
        this.render();
      } else if (target.matches("img")) target.hidden = true;
    }, true);
    navigation(this);
    // Keep the native range input attached while the pointer is down. A drag
    // back to its starting value need not generate a change event.
    this.shadowRoot.addEventListener("pointerdown", ({target}) => {
      this.pressedControl=target.closest("[data-action]")?.dataset.action;
      if (target.matches("[data-tv-seek],[data-timeline],[data-journey],[data-opacity],[data-clip-position]")) this.scrubbing = true;
    });
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
      this.shadowRoot.addEventListener(event, () => {
        if (this.scrubbing) requestAnimationFrame(() => {
          if (!this.scrubbing) return;
          this.scrubbing = false;
          this.render();
        });
      });
    }
    bindDividers(this);
    this.shadowRoot.addEventListener("change", ({ target }) => {
      if (target.matches("[data-tv-seek]")) {
        this.scrubbing=false;
        tvControl(this,"tv-seek",target.valueAsNumber/1000);
        this.render();
        return;
      }
      if (target.matches("[data-journey]")) {
        this.scrubbing=false;
        replayAction(this,"seek-journey",target.valueAsNumber);
        this.render();
        return;
      }
      if (target.matches("[data-clip-position]")) {
        this.scrubbing=false;
        seekClip(this,target);
        this.render();
        return;
      }
      if (target.matches("[data-appearance]")) {
        const field=target.dataset.appearance;
        applyAppearance(this,field,target.value);
        if (field==="preset") {
          this.render();
          this.shadowRoot.querySelector("[data-appearance=preset]")?.focus({preventScroll:true});
          return;
        }
        const divider=this.shadowRoot.querySelector(`[data-divider="${field}"]`);
        divider?.setAttribute("aria-valuenow",target.value);
        if (field==="width") this.shadowRoot.querySelector("[data-appearance=split]").value="custom";
        if (field==="split") {
          const range=this.shadowRoot.querySelector("[data-appearance=width]");
          range.value=this.appearance.width;
          range.nextElementSibling.textContent=range.value+"%";
        }
        return;
      }
      if (target.matches(".name select")) {
        chooseAirport(this, target.value);
        return;
      }
      if (target.matches("[data-timeline]")) {
        this.scrubbing = false;
        replayAction(this, "scrub", target.valueAsNumber);
        this.render();
        return;
      }
      if (target.matches("[data-wind-level]")) {
        this.windLevel=target.value;
        this.options.modelWind=true;
        if (this.rememberWeather) saveWeather(this);
        this.render();
        this.shadowRoot.querySelector("[data-wind-level]")?.focus({preventScroll:true});
        return;
      }
      if (target.matches("[data-limit]")) {
        const key=target.dataset.limit;
        this.limits[key]=key==="storm"?target.checked:Number(target.value);
        if (this.rememberWeather) saveWeather(this);
        this.render();
        this.shadowRoot.querySelector(`[data-limit="${key}"]`)?.focus({preventScroll:true});
        return;
      }
      if (target.matches("[data-density]")) {
        this.density=Number(target.value);
        if (this.rememberWeather) saveWeather(this);
        this.render();
        this.shadowRoot.querySelector("[data-density]")?.focus({preventScroll:true});
        return;
      }
      if (target.matches("[data-opacity],[data-remember]")) {
        if (target.matches("[data-remember]")) this.rememberWeather=target.checked;
        saveWeather(this);
        if (target.matches("[data-remember]")) this.render();
        return;
      }
      if (target.matches(".category")) {
        this.category = target.value;
        this.filter = "all";
        if (this.category === "history") this.options.history = true;
        resetView(this);
      } else if (target.matches("[data-layer]")) {
        this.options[target.dataset.layer] = target.checked;
        if (target.checked && ["streamlines","particles"].includes(target.dataset.layer)) {
          this.options.modelWind=true;
          this.options[target.dataset.layer==="particles"?"streamlines":"particles"]=false;
        }
        if (!this.options.modelWind) this.options.particles=this.options.streamlines=false;
        if (target.checked && target.dataset.layer==="blend" && !this.options.modelRain && !this.options.modelCloud)
          this.options.modelRain=true;
        if (target.checked && target.dataset.layer==="rain") {
          this.modelHour=0;
          this.modelPlaying=this.modelPaused=false;
        }
        if (this.rememberWeather) saveWeather(this);
        if (!this.options.rain) this.rainLoop = false;
        if (!this.options.history && this.category === "history") this.category = "all";
      } else return;
      this.render();
      this.shadowRoot.querySelector(target.matches(".category") ? ".category" :
        `[data-layer="${target.dataset.layer}"]`)?.focus({preventScroll:true});
    });
    this.shadowRoot.addEventListener("input", (e) => {
      if (e.target.matches("[data-tv-seek]")) return tvControl(this,"tv-seek",e.target.valueAsNumber/1000);
      if (e.target.matches("[data-clip-position]")) return seekClip(this,e.target);
      if (e.target.matches("input[data-appearance]")) {
        const k=e.target.dataset.appearance,v=e.target.valueAsNumber;
        this.style.setProperty(k==="width"?"--radar-split":"--"+k+"-height",k==="width"?v/(100-v)+"fr":v+"vh");
        e.target.nextElementSibling.textContent=v+(k==="width"?"%":"vh");
        return;
      }
      if (e.target.matches("[data-opacity]")) {
        if (e.target.dataset.opacity==="shade") {
          this.shadeOpacity=e.target.valueAsNumber;
          e.target.nextElementSibling.textContent=this.shadeOpacity+"%";
          this.shadowRoot.querySelector(".model-grid")?.style.setProperty("--shade",this.shadeOpacity/100);
          return;
        }
        if(e.target.dataset.opacity==="model") {
          this.modelOpacity=e.target.valueAsNumber;
          e.target.nextElementSibling.textContent=this.modelOpacity+"%";
          this.shadowRoot.querySelector(".model-grid")?.setAttribute("opacity",this.modelOpacity/100);
          return;
        }
        this.opacity = e.target.valueAsNumber;
        e.target.nextElementSibling.textContent = this.opacity+"%";
        const rain = this.shadowRoot.querySelector(".rain-canvas");
        if (rain) rain.style.opacity = this.opacity/100;
        return;
      }
      if (e.target.matches("[data-timeline]")) {
        const points = this.replay?.points || this.session.points;
        const label = sampleLabel(points[e.target.valueAsNumber]);
        e.target.setAttribute("aria-valuetext", label);
        e.target.closest(".timeline").querySelector("[data-sample]").textContent = label;
        return;
      }
      if (!e.target.matches(".search input")) return;
      this.query = e.target.value;
      const cancel = this.query && this.session;
      if (cancel) resetView(this);
      this.render(!cancel);
    });
    this.shadowRoot.addEventListener("keydown", (e) => {
      if (e.target.matches("[data-chart],[data-profile-chart]")) return seekChart(this,e,e.target);
      if (["Enter", " "].includes(e.key) && e.target.matches(".target,.windsock,[data-action=fix-pick]")) {
        e.preventDefault();
        e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }
    });
    this.shadowRoot.addEventListener("click", (e) => {
      const chart = e.target.closest("[data-chart],[data-profile-chart]");
      if (chart) return seekChart(this,e,chart);
      const airport = e.target.closest("[data-airport]");
      if (airport) {
        if (airport.dataset.airport !== this.icao) chooseAirport(this, airport.dataset.airport);
        return;
      }
      const watch = e.target.closest("[data-watch]");
      if (watch) {
        openWatches(this, watch.dataset.watch);
        return;
      }
      const el = e.target.closest(
        "[data-id],[data-tab],[data-zoom],[data-mode],[data-action],[data-flight]",
      );
      if (!el) return;
      if (el.dataset.action) {
        // A scan can replace controls between pointerdown and click. Never
        // enter an immersive layout on a release over its replacement.
        if (e.detail && ["airport-tv","cockpit","fullscreen"].includes(el.dataset.action)
            && this.pressedControl!==el.dataset.action) return;
        const action = el.dataset.action==="summary-replay"?"play-follow":el.dataset.action;
        if (["deck","clean","auto-hide","panels","quick-layout"].includes(action)) {
          if (action==="deck") this.deckOpen=!this.deckOpen;
          if (action==="clean") {this.toggleAttribute("map-only");this.deckOpen=false;}
          if (action==="panels") this.toggleAttribute("panels-hidden");
          if (action==="auto-hide") this.autoHide=!this.autoHide;
          if (action==="quick-layout") {
            applyAppearance(this,"preset",el.dataset.layout);
            this.deckOpen=false;
          }
          this.wakeControls();
          this.render();
          return;
        }
        if (action==="edit-type") return editType(this,el.dataset.plane);
        if (action==="auto-cinema") {
          this.autoCinema=!this.autoCinema;
          return this.render();
        }
        if (action==="minimal-deck") {
          this.minimalDeck=!this.minimalDeck;
          return this.render();
        }
        if (action==="scene-return") {
          const filters=this.director?.library||this.session?.sceneFilters;
          const exit=this.director?.tvEntered;
          resetView(this);
          this.render();
          const back=()=>openLibrary(this,"scenes",filters);
          if (exit && this.matches(":fullscreen,[wide-map]")) fullscreen(this).then(back);
          else back();
          return;
        }
        if (["tv-pause","tv-speed","tv-rewind"].includes(action)) return tvControl(this,action);
        if (this.director?.tv && action==="tv-map") {
          this.director.liveMap=!this.director.liveMap;
          return this.render();
        }
        if (this.director?.tv && action==="tv-clean") {
          this.director.clean=!this.director.clean;
          return this.render();
        }
        if (this.director?.tv && action==="tv-theatre") {
          const d=this.director;
          if (d.layout==="Flight theatre") d.layout=d.priorLayout||"Split";
          else {d.priorLayout=d.layout;d.layout="Flight theatre";}
          return this.render();
        }
        if (this.director?.tv && action==="tv-layout") return cycleLayout(this);
        if (this.director?.tv && ["tv-previous","tv-next","tv-restart"].includes(action)) {
          return stepTV(this,action==="tv-restart"?0:action==="tv-previous"?-1:1);
        }
        if (action==="director-options") return directorSettings(this);
        if (action==="live-director") return toggleDirector(this);
        if (this.director && action==="airport-tv") {
          const d=this.director;
          if (d.library) {
            this.director=null;
            resetView(this);
            if (d.tvEntered && this.matches(":fullscreen,[wide-map]")) return fullscreen(this);
            return this.render();
          }
          d.resume=null;d.pausedAt=null;d.speed=1;
          d.tv=!d.tv;
          d.viewAngle=undefined;
          d.until=0;d.break=false;
          if (d.tv && !this.matches(":fullscreen,[wide-map]")) {
            d.tvEntered=true;
            return fullscreen(this);
          }
          if (!d.tv && d.tvEntered) {d.tvEntered=false;if (this.matches(":fullscreen,[wide-map]")) return fullscreen(this);}
          return this.render();
        }
        if (this.director && action==="resume-director") {
          this.director.until=0;
          return this.render();
        }
        if (["follow","stop-follow","play-follow","auto-replay","previous","next"].includes(action)) {
          if (this.boost?.automatic) this.boost=null;
          this.director=null;
        }
        if (action==="cockpit" && this.session && !this.session.airport) {
          this.cockpit=!this.cockpit;
          if (this.cockpit) {
            this.instruments=true;
            this.removeAttribute("panels-hidden");
            if (!this.matches(":fullscreen,[wide-map]")) return fullscreen(this);
          }
          return this.render();
        }
        if (action==="instruments") this.cockpit=false;
        if (action==="runway-clips") return openClips(this);
        if (["loop","camera","camera-mode","side-size","cinema-only","end-view","slow-focus","perspective","side-track","replay-sound","bookmark","movement","step-movement","all-scans"].includes(action))
          return directorAction(this,action,el);
        if (action==="boost" && this.follow && !this.replay) {
          if (this.director) this.director.holdScans=true;
          this.boost=this.boost?.left || this.boost?.waiting?null:{session:this.session,left:3,note:"Early scans complete"};
          this.render();
          return;
        }
        if (action==="dismiss-summary") this.endedFlight=this.finished=null;
        if (action==="fold") {
          const folded=this.folded??=new Set();
          const part=el.dataset.section;
          if (folded.has(part)) folded.delete(part); else folded.add(part);
        }
        if (action==="ended-export" || action==="ended-replay") {
          if (this.finished?.icao!==this.icao || String(this.finished.centre)!==String(this.data.centre)) return;
          if (action==="ended-export") return downloadTrack(this,this.finished);
          return showHistory(this,this.finished);
        }
        if (action==="export-track") return downloadTrack(this);
        if (action==="fix-pick") {
          replayAction(this,"scrub",Number(el.dataset.index));
          this.render();
          return;
        }
        if (action==="registration-history") {
          const registration=el.dataset.registration;
          openLibrary(this,"flight-history",{registration,label:registration+" · "+this.icao});
          return;
        }
        if (action==="star-flight" || action==="favourites" || action==="spotting") {
          const frame=el.dataset.plane && replayFrame(this);
          const p=el.dataset.plane && (frame?.traffic || (frame?[frame]:[...this.planes,...this.history])).find(p=>p.id===el.dataset.plane);
          if (this.replay?.journey && this.replay.playing) {
            replayAction(this,"play-follow");
            this.render();
          } else if (frame) this.replay.playing=false;
          const track=frame && this.session?.archived && !this.session.airport && this.session.key?this.session:null;
          openFavourites(this,p && track?{...p,record:{key:track.key,start:track.points[0].time,end:track.points.at(-1).time}}:p,openLibrary,action==="spotting");
          return;
        }
        if (action==="appearance") {
          this.showDisplay=!this.showDisplay;
          this.layers=false;
        }
        if (action==="collapse-stats") applyAppearance(this,"totals",this.hideStats?"show":"hide");
        if (action==="estimate-position") this.estimatePosition=!this.estimatePosition;
        if (action==="focus-follow") applyAppearance(this,"workspace",this.hasAttribute("focus-follow")?"board":"focus");
        if (action==="appearance-reset") { applyAppearance(this,"reset"); this.hideStats=false; }
        if (action === "weather-info") {
          openWeather(this);
          return;
        }
        if (action==="show-layers") {
          this.showDisplay=false; this.layers=true;
          this.render();
          const menu=this.shadowRoot.querySelector(".layers");
          menu?.scrollIntoView({block:"center"});
          menu?.querySelector("button")?.focus({preventScroll:true});
          return;
        }
        if (action==="lost-panel") this.lostCollapsed=!this.lostCollapsed;
        if (action==="solo-replay" || action==="back-replay") {
          switchReplay(this,action);
          return;
        }
        if (action==="inspect-record" && this.session?.airport) {
          delete this.replay.hold;
          this.replay.queue=null;
          this.replay.plane=el.dataset.plane;
          this.replay.playing=false;
        }
        if (action==="toggle-weather") this.weatherCollapsed=!this.weatherCollapsed;
        if (action==="verify-weather") this.showVerification=!this.showVerification;
        if (action==="toggle-trends") this.hideTrends=el.getAttribute("aria-expanded")==="true";
        if (action==="precip-play" && this.online) {
          const playing=this.modelPlaying && this.options.modelRain && this.options.modelCloud;
          Object.assign(this.options,{modelRain:true,modelCloud:true,blend:true});
          this.modelOpen=true;
          if (!playing) {
            this.modelPlaying=false;
            this.modelPaused=true;
            if (this.modelHour>=(this.horizon||6) || this.modelHour<0) this.modelHour=0;
          }
          modelAction(this,"model-play",el);
          // Keep playback controls under the pointer when the timeline opens.
          this.reveal=null;
        }
        if (action==="runway-hour" && this.online) {
          if (!modelEnabled(this)) this.options.modelWind=true;
          this.modelOpen=true;
          modelAction(this,"model-hour",{dataset:{hour:el.dataset.runwayHour}});
          this.render();
          this.shadowRoot.querySelector(`[data-pair="${el.dataset.pair}"][data-runway-hour="${this.modelHour}"]`)?.focus({preventScroll:true});
          return;
        }
        if (action==="forecast-span") {
          this.horizon=this.horizon===12?6:12;
          if (this.horizon===6 && this.modelHour>6)
            modelAction(this,"model-hour",{dataset:{hour:modelFrame(this,6)?6:0}});
        }
        if (action==="forecast-pick" && this.online) {
          if (!modelEnabled(this)) this.options.modelWind=true;
          this.modelOpen=true;
          modelAction(this,"model-hour",{dataset:{hour:el.dataset.offset ?? el.dataset.period ?? el.dataset.watchHour ?? el.dataset.change}});
          this.reveal=".model-hours";
        }
        if (action==="forecast-panel") {
          this.forecastOpen=!this.forecastOpen;
          this.reveal=this.forecastOpen?".outlook":null;
        }
        if (action.startsWith("model-")) modelAction(this,action,el);
        if (action==="weather-preset") weatherPreset(this,el.dataset.preset);
        if ((action==="model-toggle" || action==="weather-preset") && this.modelOpen)
          this.reveal=".model-hours";
        if (action==="model-cell" && this.modelCell!=null) this.reveal=".model-detail";
        if (action==="surface-wind") {
          this.windLevel="surface";
          saveWeather(this);
        }
        if (action==="use-model") {
          this.options.rain=this.rainLoop=false;
          this.options.modelRain=true;
          saveWeather(this);
        }
        if (action === "rain-loop") this.rainLoop = !this.rainLoop;
        if (action==="fly") {
          if (!this.shadowRoot.querySelector(".flight-game")) {
            import("./flight-game.js").then(({openFlight})=>openFlight(this)).catch(()=>{
              el.textContent="Reload to open Flight arcade";
            });
          }
          return;
        }
        if (action === "catalogue" || action === "find-airport" || action === "flight-history" || action==="scenes" || action==="movement-library" || action==="activity" || action==="daily" || action==="operations") {
          openLibrary(this,action,el.dataset.type);
          return;
        }
        if (action === "default-airport") {
          this.setConfig(this.config);
          this.shadowRoot.querySelector(".name select")?.focus({preventScroll:true});
          return;
        }
        if (action === "reload") {
          window.location.reload();
          return;
        }
        if (action === "clear-search") this.query = "";
        else if (action === "reset") {
          if (this.session) setZoom(this,1);
          else resetView(this);
        }
        else if (action === "fullscreen") {
          fullscreen(this);
          return;
        } else if (action === "uncertain") {
          this.category = "uncertain";
          resetView(this);
        } else if (action === "follow" || action === "stop-follow") {
          if (this.session) { rememberFlight(this); resetView(this); }
          else startFollow(this, el.dataset.plane);
        } else if (action==="journey-cue" && this.replay?.journey) {
          replayAction(this,"seek-journey",Number(el.dataset.second));
        } else if (["journey","illustrate-final","journey-reference","journey-size","journey-layout","journey-evidence","watch-landing","auto-replay","continue-landing","play-follow","live-follow","previous","next","rate","timed","skip-gaps","smooth","illustrate","instruments","overview"].includes(action)) {
          replayAction(this, action);
        } else if (action === "auto") {
          setZoom(this, this.zoom, !this.session.auto);
        } else if (action === "layers") { this.showDisplay=false; this.layers = !this.layers; }
        else if (action === "eta") {
          this.query = "";
          this.category = "all";
          this.tab = "arrivals";
          this.mode = "live";
          this.filter = "all";
        } else if (["air", "ground", "overhead", "all"].includes(action)) {
          this.filter = this.filter === action ? "all" : action;
          this.tab = "traffic";
          this.mode = "live";
          this.category = "all";
          resetView(this);
        } else if (
          ["expanded", "labels", "detail", "metar", "quota", "mini"].includes(action)
        ) {
          this[action] = !this[action];
        }
      } else if (el.dataset.flight) {
        this.openFlight =
          this.openFlight === el.dataset.flight ? null : el.dataset.flight;
      } else if (el.dataset.id) {
        if (this.tab !== "traffic") {
          this.filter = "all";
          this.category = "all";
        }
        if (this.session?.archived && el.classList.contains("target")) {
          if (this.session.airport) {
            delete this.replay.hold;
            this.replay.queue=null;
            this.replay.plane=el.dataset.id;
            this.replay.playing=false;
            this.render();
          }
          return;
        }
        if (this.director) inspectAircraft(this,el.dataset.id);
        else if (this.session && (this.session.archived || this.session.id !== el.dataset.id)) resetView(this);
        this.replay = null;
        this.selected = el.dataset.id;
        this.mode = "live";
        if (el.classList.contains("locate")) {
          this.query = "";
          this.detail = true;
        }
        this.tab = "traffic";
        const p = [...this.planes, ...this.history].find((p) => p.id === this.selected);
        if (p && Math.hypot(p.east_km - this.view[0], p.north_km - this.view[1]) >
            this.data.radius_km / this.zoom) this.view = [p.east_km, p.north_km];
      } else if (el.dataset.mode) this.mode = el.dataset.mode;
      else if (el.dataset.tab) {
        this.tab = el.dataset.tab;
        this.category = "all";
        this.filter = "all";
        if (this.tab === "traffic") this.mode = "live";
      } else
        setZoom(this, Math.max(
          1,
          Math.min(8, this.zoom * Number(el.dataset.zoom)),
        ));
      this.render();
      if (["journey","watch-landing","journey-size"].includes(el.dataset.action) &&
          this.replay?.journey && !this.matches(":fullscreen,[wide-map]"))
        this.shadowRoot.querySelector(".scope")?.scrollIntoView({block:"start"});
      if (el.dataset.action==="focus-follow") {
        const pane=this.shadowRoot.querySelector(".tracker");
        if (pane) {pane.scrollTop=0;pane.scrollIntoView({block:"nearest"});}
      }
      if (el.dataset.action === "clear-search")
        this.shadowRoot.querySelector(".search input")?.focus({ preventScroll: true });
      if (el.classList.contains("locate"))
        this.shadowRoot
          .querySelector(".chart")
          ?.scrollIntoView({ block: "nearest" });
      if (el.dataset.flight && this.openFlight) {
        const list = this.shadowRoot.querySelector(".list");
        const selected = list.querySelector(
          "[data-flight][aria-expanded=true]",
        ).parentElement;
        list.scrollTop +=
          selected.getBoundingClientRect().top -
          list.getBoundingClientRect().top;
      }
    });
  }
  connectedCallback() {
    for (const event of ["pointerdown","keydown","wheel","visibilitychange"])
      document.addEventListener(event,this.cancelUpgrade,true);
    document.addEventListener("visibilitychange",this.resumeUpgrade);
    this.motion.addEventListener("change",this.motionChanged);
    this.visibility.observe(this);
    if (this.data) this.render();
    this.tick();
    this.timer = setInterval(() => this.tick(), 1000);
  }
  disconnectedCallback() {
    this.shadowRoot?.querySelector(".flight-game[open]")?.close();
    this.shadowRoot.querySelector(".flight-game")?.close();
    muteReplay(this);
    syncHeading(this,true);
    this.cancelUpgrade();
    for (const event of ["pointerdown","keydown","wheel","visibilitychange"])
      document.removeEventListener(event,this.cancelUpgrade,true);
    document.removeEventListener("visibilitychange",this.resumeUpgrade);
    this.motion.removeEventListener("change",this.motionChanged);
    stopWind(this);
    this.rainView = null;
    clearTimeout(this.playTimer);
    clearTimeout(this.clipUpdate);
    cancelAnimationFrame(this.clipFrame);
    this.labelObserver.disconnect();
    this.visibility.disconnect();
    clearInterval(this.timer);
    this.scrubbing = false;
    this.drag = null;
  }
  // HA can leave a previously active tab frozen on its last successful
  // sample after a restart. Recover only on the dedicated, idle dashboard.
  recoverIfStale(now) {
    const age=now-Date.parse(this.data?.updated);
    const stale=age>Math.max(600000,(this.data?.radar_interval_seconds||210)*2500);
    const safe=this.isConnected && this.online && stale && !this.upgradeDue &&
      /^\/airport-traffic(?:\/\d+)?\/?$/.test(location.pathname) && !location.search &&
      !document.hidden && !this.offscreen && navigator.onLine && !this.session && !this.query &&
      !this.layers && !this.preview && !this.showDisplay && !this.shadowRoot.activeElement &&
      !this.matches(":fullscreen,[wide-map]") && !this.shadowRoot.querySelector("dialog[open]") &&
      now-(this.lastInteraction||0)>30000;
    const notice=this.shadowRoot.querySelector(".stale-session");
    if (!safe) {
      this.reconnectDue=null;
      notice?.remove();
      return;
    }
    const key="airport-recovery:"+this.entity;
    try {
      const previous=JSON.parse(sessionStorage.getItem(key));
      if (previous && (previous.updated===this.data.updated || now-previous.time<1800000)) return;
      this.reconnectDue??=now+15000;
      if (!notice) this.shell.querySelector("header")?.insertAdjacentHTML("afterend",
        '<div class="version-notice stale-session" role="status">Radar update overdue · Reconnecting in 15 seconds unless you interact.</div>');
      if (now>=this.reconnectDue) {
        sessionStorage.setItem(key,JSON.stringify({updated:this.data.updated,time:now}));
        location.reload();
      }
    } catch { /* Do not auto-reload without a loop guard. */ }
  }
  tick() {
    // HA may update an existing state object after an integration reload.
    const version=this.last?.[0]?.attributes?.integration_version;
    if (version && version!==this.loadedVersion && !this.scrubbing && !this.shadowRoot.querySelector("dialog[open]")) {
      this.loadedVersion=version;
      this.render();
    }
    if (this.startupUntil && Date.now()>=this.startupUntil) this.hass=this._hass;
    if (!this.pendingUpgrade) this.recoverIfStale(Date.now());
    if (this.pendingUpgrade && !this.upgradeDue && /^\/airport-traffic(?:\/\d+)?\/?$/.test(location.pathname) && Date.now()-(this.lastInteraction||0)>30000 &&
        this.last[0]?.attributes?.integration_version===this.checkedUpgrade && !this.offscreen &&
        !this.shadowRoot.activeElement && !this.showDisplay && !location.search) this.resumeUpgrade();
    if (this.upgradeDue) {
      const label=this.shadowRoot.querySelector("[data-upgrade]");
      if (label) {
        const seconds=Math.max(0,Math.ceil((this.upgradeDue-Date.now())/1000));
        label.textContent=`Reloading in ${seconds} second${seconds===1?"":"s"} unless you interact.`;
      }
    }
    if (this.upgradeDue && Date.now()>=this.upgradeDue) {
      this.cancelUpgrade();
      if (!document.hidden && !this.session && !this.director && !this.query && !this.preview && !this.layers && !this.shadowRoot.activeElement &&
          !this.shadowRoot.querySelector("dialog[open]") && !this.matches(":fullscreen,[wide-map]") &&
          this.last[0]?.attributes?.integration_version===this.checkedUpgrade &&
          /^\/airport-traffic(?:\/\d+)?\/?$/.test(location.pathname) && !location.search) {
        try {
          this.pendingUpgrade=false;
          const key="airport-upgrade:"+this.checkedUpgrade;
          if (!sessionStorage.getItem(key)) {
            sessionStorage.setItem(key,"1");
            location.reload();
            return;
          }
        } catch { /* Manual reload is always available. */ }
      }
    }
    refreshPreview(this);
    tickModel(this);
    tickRain(this);
    refreshModel(this);
    const now = Date.now();
    if (this.director && !document.hidden && (this.director.until<=now || this.director.departureDue<=now)) {
      delete this.director.departureDue;
      this.render();
    }
    if (this.runwayExpiry && this.runwayExpiry<=now) {this.runwayExpiry=null;this.render();}
    if (this.expiry <= now || (this.session && now >= this.followDeadline)) this.render();
    tickReplay(this, now);
    tickFollow(this);
    if (this.director?.tv) {tickBroadcast(this);tickTransport(this);}
    for (const label of this.shadowRoot.querySelectorAll("[data-wx-age]"))
      label.textContent=weatherAge(Number(label.dataset.wxAge));
    for (const label of this.shadowRoot.querySelectorAll("[data-age]"))
      label.textContent = ageLabel(Number(label.dataset.age), now);
    for (const dot of this.shadowRoot.querySelectorAll(".vector circle")) {
      const elapsed = now - Number(dot.dataset.start);
      const duration = Number(dot.dataset.duration);
      if (elapsed >= duration || elapsed < 0) dot.parentNode.remove();
      else {
        const kmOnMap=Number(dot.dataset.length)*elapsed/duration;
        dot.setAttribute("cy",-kmOnMap);
        const halo=dot.parentNode.querySelector(".uncertainty");
        if (halo) {
          halo.setAttribute("cy",-kmOnMap);
          halo.setAttribute("rx",6+kmOnMap*Number(halo.dataset.spread));
          halo.setAttribute("ry",6+kmOnMap*.1);
        }
      }
    }
    const forecast = this.shadowRoot.querySelector(".forecast:not(.replay-mark)");
    if (forecast && !this.shadowRoot.querySelector(".vector")) forecast.remove();
    else if (forecast?.hasAttribute("data-estimate") && !this.shadowRoot.querySelector("[data-follow-vector]")) {
      forecast.textContent = "○ Predicted · up to 60s";
      forecast.removeAttribute("data-estimate");
    }
    for (const prediction of this.shadowRoot.querySelectorAll("[data-projection-end]"))
      prediction.textContent = predictionNote(Number(prediction.dataset.projectionEnd), prediction.dataset.turn === "true");
    const age = this.shadowRoot.querySelector(".freshness");
    if (age) age.textContent = radarAge(this.data.updated, this.data.radar_interval_seconds);
  }
  getCardSize() {
    return 13;
  }
  setConfig(config) {
    this.config = config;
    applyAppearance(this);
    this.resetAirport();
    if (this._hass) this.hass = this._hass;
  }
  resetAirport() {
    this.startupUntil=null;
    this.cockpit=false;
    this.landing=null;
    this.endedFlight=this.finished=null;
    syncHeading(this,true);
    this.reveal=null;
    this.weatherKey=null;
    this.rainLoop = false;
    this.lastRain = this.rainView = null;
    this.model = null;
    this.instruments = this.weatherCollapsed = false;
    this.entity = this.config.entity;
    this.preview = this.away = null;
    this.missingTerrain = this.quota = false;
    this.previousTab = null;
    this.shadowRoot.querySelector(".flight-game[open]")?.close();
    this.shadowRoot.querySelector("dialog")?.remove();
    this.director = this.session = null;
    this.restored = false;
    resetView(this);
    this.layers = false;
    this.panelPositions=this.panelDrag=this.drag = null;
    this.watchToken = null;
    this.watches = new Set();
    this.category = "all";
    this.query = "";
    this.history = [];
    this.expiry = Infinity;
    this.options = cardOptions(this.config);
    this.zoom = this.options.zoom;
    this.filter = "all";
    this.expanded = this.options.stacked;
    this.labels = this.options.labels;
    this.metar = false;
    this.openFlight = null;
    this.detail = this.options.details;
    this.icao = null;
    this.mapKey = null;
    this.tab = this.options.default_tab;
    this.mode = "live";
    this.trails = new Map();
    this.previous = new Map();
    this.selected = null;
    this.last = [];
    this.siblings = {};
    this.data = null;
    this.online = false;
    this.planes = [];
    this.timing = this.board = this.weather = null;
    this.hasTiming = false;
    this.movements = {};
  }
  set hass(hass) {
    const userChanged = !!this._hass && this._hass.user?.id !== hass.user?.id;
    this._hass = hass;
    if (!this.config) return;
    applyAppearance(this);
    if (this.away && (userChanged || !isAirport(hass.states[this.config.entity]) ||
        (!this.preview && !isAirport(hass.states[this.entity])))) this.resetAirport();
    if (this.preview) {
      const source = hass.states[this.config.entity].attributes;
      if (this.observeQuota(source) && this.data) this.render();
      return;
    }
    const radar = hass.states[this.entity];
    const icao = isAirport(radar)
      ? radar.attributes.airport_icao
      : this.data?.airport_icao;
    if (!icao) {
      if (this.config.entity) {
        this.startupUntil??=Date.now()+45000;
        if (Date.now()<this.startupUntil && this.startupUntil) {
          this.shell.innerHTML=empty("Connecting to airport","Waiting for Home Assistant to load the Airborne sensor…");
          return;
        }
        this.startupUntil=0;
      }
      this.shell.innerHTML = empty(
        this.config.entity ? "Airport unavailable" : "Choose an airport",
        this.config.entity
          ? "Check the Airborne sensor or select another airport in the card settings."
          : "Choose a configured airport in the card settings. If the list is empty, wait for Home Assistant to finish loading or check Devices & services.",
      );
      return;
    }
    this.startupUntil=null;
    const count = Object.keys(hass.states).length;
    if (
      this.icao !== icao ||
      this.count !== count ||
      this.last[0] !== radar ||
      !this.siblings.live_arrivals ||
      !this.siblings.live_departures
    ) {
      this.siblings = {};
      for (const s of Object.values(hass.states)) {
        if (s.attributes?.airport_icao === icao)
          this.siblings[s.attributes.za_sensor] = s.entity_id;
      }
      this.count = count;
      this.icao = icao;
    }
    const weather = hass.states[this.siblings.temperature],
      board = hass.states[this.siblings.inbound];
    const arrivals = hass.states[this.siblings.live_arrivals],
      departures = hass.states[this.siblings.live_departures];
    const timing = hass.states[this.siblings.matched_flights];
    const current = [radar, weather, board, arrivals, departures, timing];
    if (this.options.home) current.push(hass.config?.latitude, hass.config?.longitude);
    this.updateData(current, userChanged);
  }
  updateData(current, userChanged = false) {
    const [radar, weather, board, arrivals, departures, timing] = current;
    if (userChanged || !this.weatherKey || this.weatherAirport!==this.icao) {
      this.weatherAirport=this.icao;
      this.model=null;
      this.rainLoop=false;
      loadWeather(this,cardOptions(this.config));
    }
    if (userChanged) { this.idVisits=null; this.budget = null; this.endedFlight=this.finished=null; }
    this.observeQuota(radar?.attributes);
    if (userChanged) {
      this.model = null;
      this.director = this.session = null;
      this.restored = false;
      resetView(this);
      this.trails.clear();
      this.previous.clear();
      this.watches.clear();
      this.stars=[];
      this.watchToken = null;
      this.shadowRoot.querySelector(".flight-game[open]")?.close();
      this.shadowRoot.querySelector("dialog")?.remove();
    }
    if (!userChanged && current.every((v, i) => v === this.last[i]) && this.last.length) return;
    this.last = current;
    this.loadedVersion=radar?.attributes?.integration_version;
    const attrs = radar?.attributes;
    this.online = !!(
      Array.isArray(attrs?.aircraft) && radar.state !== "unavailable"
    );
    this.weather =
      weather?.state === "unavailable" ? null : weather?.attributes;
    this.board = board?.state === "unavailable" ? null : board?.attributes;
    if (this.online) {
      if (!this.preview && (userChanged || this.data?.updated !== attrs.updated)) this.readWatches();
      if (this.data && String(this.data.centre) !== String(attrs.centre)) resetView(this);
      if (this.options.trails && this.data?.updated !== attrs.updated) {
        if (
          String(this.data?.centre) !== String(attrs.centre) ||
          Date.parse(attrs.updated) - Date.parse(this.data?.updated) > 900000
        )
          this.trails.clear();
        const next = new Map();
        for (const p of attrs.aircraft) {
          const history = this.trails.get(p.id) || [];
          next.set(p.id, [...history.slice(-11), [p.east_km, p.north_km]]);
        }
        this.trails = next;
      }
      if (this.data?.updated !== attrs.updated)
        this.previous = new Map((this.data?.aircraft || []).map((p) => [p.id, p]));
      const refreshed = this.data?.updated !== attrs.updated;
      this.data = attrs;
      if (refreshed) this.shadowRoot.querySelector(".library-dialog[open]")?.dispatchEvent(new Event("reports"));
    } else {
      this.previous.clear();
      this.trails.clear();
    }
    this.planes = this.online ? identify(this,attrs.aircraft) : [];
    this.history = this.online ? (attrs.last_seen || []) : [];
    this.movements = {
      arrivals:
        arrivals?.state === "unavailable"
          ? undefined
          : arrivals?.attributes.arrivals,
      departures:
        departures?.state === "unavailable"
          ? undefined
          : departures?.attributes.departures,
    };
    this.hasTiming = !!timing;
    this.timing = timing?.state === "unavailable" ? null : timing?.attributes;
    if (
      (this.mode === "schedule" && !this.data?.board_enabled) ||
      (this.mode === "timing" && !this.hasTiming)
    )
      this.mode = "live";
    if (!this.online) this.filter = "all";
    // Capture reports even while a drag or an open alerts dialog defers painting.
    if (this.drag || this.scrubbing || this.shadowRoot.querySelector("dialog[open]")) updateFollow(this);
    this.render();
  }

  async readWatches() {
    if (!this._hass.callWS) return;
    const token = this.watchToken = {};
    try {
      const { watches, favourites=[] } = await this._hass.callWS({
        type: "ha_airport_traffic_za/watches", icao: this.icao, action: "list",
      });
      if (token !== this.watchToken) return;
      const keys = new Set(watches.map((w) => w.key));
      const sameStars=JSON.stringify(this.stars || [])===JSON.stringify(favourites);
      this.stars=favourites;
      if (sameStars && keys.size === this.watches.size && [...keys].every((key) => this.watches.has(key))) return;
      this.watches = keys;
      this.render();
    } catch {
      if (token === this.watchToken && this.watches.size) {
        this.watches.clear();
        this.render();
      }
    }
  }

  displayTools() {
    const size=(key,label,initial)=>`<label>${label}<input type="range" min="22" max="45" value="${this[key]??initial}" data-panel-size="${key}"><span>${this[key]??initial}%</span></label>`;
    if (this.hasAttribute("map-only")) return '<button class="restore-tools" data-action="clean">Show controls</button>';
    return `<div class="display-tools"><button data-action="deck" aria-expanded="${!!this.deckOpen}">View ▾</button>
      ${this.deckOpen?`<div class="view-menu">
        <b>Saved layout</b>
        <div>${["Radar","Follow","Weather","Spotting"].map(label=>`<button data-action="quick-layout" data-layout="${label.toLowerCase()}" aria-pressed="${this.appearance?.preset===label.toLowerCase()}">${label}</button>`).join("")}</div>
        <section>${size("wxwidth","Weather",28)}${size("flightwidth","Instruments",30)}</section>
        <button data-action="panels">${this.hasAttribute("panels-hidden")?"Show":"Hide"} panels</button>
        <button data-action="auto-hide" aria-pressed="${!!this.autoHide}">Auto-hide · 5s</button>
        <button data-action="clean">Map only</button>
      </div>`:""}</div>`;
  }

  observeQuota(status) {
    if (!Number.isFinite(status?.radar_requests)) return false;
    const day = status.radar_quota_day ?? Math.floor(Date.now()/86400000);
    const calls = status.radar_requests;
    if (this.budget && (day < this.budget.day || day === this.budget.day && calls <= this.budget.calls)) return false;
    this.budget = {day,calls};
    return true;
  }

  quotaBar(status, limited) {
    const {
      radar_daily_limit: limit,
      radar_requests: reported,
      radar_interval_seconds: seconds,
    } = status;
    const day = Math.floor(Date.now()/86400000);
    const calls = this.budget?.day === day ? this.budget.calls :
      status.radar_quota_day < day ? 0 : reported;
    const entries = status.free_airports ?? 1;
    const reserve = entries ? Math.ceil(((day+1)*86400-Date.now()/1000)/210) + entries : 0;
    const spare = limited ? 0 : Math.max(0,limit-calls-reserve);
    if (
      ![limit, calls, seconds].every(Number.isFinite) ||
      limit <= 0 ||
      calls < 0 ||
      seconds <= 0
    )
      return "";
    const percent = Math.min(100, (100 * calls) / limit);
    const caution = limited || percent >= 85;
    return `<button class="quota ${caution ? "amber" : ""}" data-action="quota" aria-expanded="${!!this.quota}">
      <span>Free radar quota</span>
      <span class="meter" aria-hidden="true"><i style="width:${percent}%"></i></span>
      <strong>${calls} / ${limit} <small>local</small></strong>
      ${icon("chevron", 14)}
    </button>
    ${
      this.quota
        ? `<div class="budget">
      <b>adsb.lol · ${limit} requests per public IP per day</b>
      <div class="mint">Quick view · About ${spare} spare requests after scheduled updates</div>
      <div>This integration counted ${calls} requests across all free airports in the current quota window. Other apps may use the same allowance. The provider’s remaining balance is unknown.</div>
      <div>${esc(this.icao)} ${this.preview ? `refreshes every ${seconds} s while visible. Configured airports have priority.` : `polls every ${seconds} s · about ${Math.ceil(86400 / seconds)} scheduled requests per day.`}</div>
      <div>Dashboard ${esc(cardVersion)} · Integration ${esc(status.integration_version)}${status.integration_version && status.integration_version !== cardVersion ? " · Reload the dashboard" : ""}</div>
    </div>`
        : ""
    }`;
  }

  render(searching = false) {
    if (this.panelDrag) {this.panelPending=true;return;}
    syncHeading(this);
    if (this.drag) {
      this.drag.pending = true;
      return;
    }
    if (this.resizing || this.scrubbing || this.shadowRoot.querySelector("dialog[open]")) return;
    const root = this.shadowRoot,
      d = this.data || this.last[0]?.attributes || {},
      w = this.weather,
      timing = this.mode === "timing",
      b = timing ? this.timing : this.board;
    const status = this.last[0]?.attributes || {};
    const until = status.rate_limited_until;
    const limited = !this.online && Date.parse(until) > Date.now();
    const message = previewMessage(this.preview);
    const radarMessage = message?.[0] || (limited ? "Radar rate limited" : this._hass?.connected===false || this._hass?.config?.state==="STARTING"?"Reconnecting to airport":"Radar unavailable");
    const radarDetail = message?.[1] || (limited
      ? `Requests paused. Automatic retry from ${clock(until)} SAST.`
      : "Waiting for a new position report.");
    const traffic = this.tab === "traffic",
      live = this.mode === "live";
    const estimates = (this.movements.arrivals || []).filter((r) => r.time_source === "calculated");
    const next = estimates.find((r) => !waiting(r.time));
    const awaiting = !next && estimates.length > 0;
    const acsa = d.acsa?.startsWith("https://www.airports.co.za/airports/")
      ? d.acsa
      : null;
    const scroll = root.querySelector(".list")?.scrollTop || 0;
    const vertical=[".chart .outlook-body",".tracker"].map(selector=>[selector,root.querySelector(selector)?.scrollTop || 0]);
    const previousStrip=root.querySelector(".outlook-strip");
    const outlookScroll=previousStrip?.scrollLeft || 0;
    const previousWidth=previousStrip?.clientWidth;
    const wasInMap=!!previousStrip?.closest(".wx-hud");
    const oldOffset=previousStrip?.querySelector('[aria-pressed=true]')?.dataset.offset;
    const deckScroll=root.querySelector(".cockpit-panel")?.scrollTop || 0;
    const optionScroll=root.querySelector(".play-options")?.scrollLeft || 0;
    const instrumentScroll=root.querySelector(".instrument-body")?.scrollTop || 0;
    const riskScroll=root.querySelector(".risk-strip")?.scrollLeft || 0;
    this.summaryOpen=root.querySelector(".summary-detail")?.open ?? false;
    this.crossOpen=root.querySelector(".change-panel details")?.open ?? this.crossOpen;
    const hudScroll=root.querySelector(".wx-hud")?.scrollTop || 0;
    const layerScroll = root.querySelector(".layers")?.scrollTop || 0;
    const positions = scrollPositions(this);
    const focus = root.activeElement;
    updateFollow(this);
    directLive(this);
    prepareLanding(this,this.session?.continueLanding && finalLeg(this));
    const range = d.radius_km / this.zoom,
      scale = 224 / range;
    const air = (p) => !p.ground && !p.uncertain && p.altitude_ft != null;
    const match = {
      all: () => true,
      ground: (p) => p.ground,
      air,
      overhead: (p) => air(p) && p.distance_km <= d.overhead_km,
    };
    const find = searchFlights(this.query, this.timing, this.planes);
    const colours = this.options.colours;
    const planes = classify(this.planes, this.timing, this.watches, colours)
      .map(p=>({...p,starred:favourite(this,p)}))
      .filter(match[this.filter]).filter(find)
      .filter((p) => this.category === "all" || p.tags[this.category]);
    const now = Date.now();
    const recent = this.history
      .map((p) => ({ ...p, historical: true, expires: Date.parse(p.observed) + 900000 }))
      .filter((p) => p.expires > now);
    const etaTimes = [
      ...estimates.map((r) => r.time),
      ...this.planes.map((p) => p.calculated_eta),
      ...(this.timing?.arrivals || []).filter((r) => r.movement === "approaching").map((r) => r.time),
    ].map(Date.parse).filter((time) => time > now);
    this.expiry = Math.min(Infinity, ...recent.map((p) => p.expires), ...etaTimes);
    const history = this.filter === "all" && this.options.history &&
      ["history", "all"].includes(this.category) ? recent.filter(find) : [];
    const current = this.lost ? (this.online && this.options.history ?
      history.find(p => p.id === this.session.id) : null) :
      planes.find((p) => p.id === this.selected) ||
      history.find((p) => p.id === this.selected) ||
      planes.find(air) ||
      planes[0] || history[0];
    if (!this.query && !this.session) this.selected = current?.id;
    const available = this.lost ? planes.filter(p => p.id !== this.session.id) : planes;
    const plotted = this.category === "history" ? history :
      current?.historical ? [...available, current] : available;
    const frame = replayFrame(this);
    syncModel(this);
    const displayTrails = this.session && !this.session.airport && (this.options.trails || frame) ?
      new Map(this.trails).set(this.session.id, followTrail(this)) : this.trails;
    const config = this._hass.config;
    const home = this.options.home && Number.isFinite(config?.longitude) &&
      Number.isFinite(config?.latitude) ? [config.longitude, config.latitude] : null;
    const activity=runwayActivity(this);
    this.runwayExpiry=activity?Math.min(...[Date.parse(d.updated)+600000,...this.planes.filter(p=>p.runway_hint).map(p=>Date.parse(p.observed)+360000),...["departures","arrivals"].flatMap(k=>(this.movements[k]||[]).filter(r=>r.runway_hint).map(r=>Date.parse(r.time)+1200000))].filter(t=>t>Date.now())):null;
    const mapKey = [activity?.end,d.centre, d.airport_icao, range, this.view, home,
      this.options.runways, this.options.extensions].join(":");
    if ((this.online || frame || this.director?.show) && this.mapKey !== mapKey) {
      const options = this.missingTerrain ? {...this.options, terrain: false} : this.options;
      this.base = basemap(d, scale, {...options,activeEnd:activity?.end}, this.view, home);
      this.mapKey = mapKey;
    }
    const wide = this.matches(":fullscreen") || this.hasAttribute("wide-map");
    const tv=wide && this.director?.tv;
    this.toggleAttribute("airport-tv",!!tv);
    if (!wide || tv || !this.session || this.session.airport) this.cockpit=false;
    this.toggleAttribute("flight-deck",!!this.cockpit);
    const fieldFrame=windFrame(this,modelFrame(this));
    const outlook=forecastPanel(this);
    const routes = current && !current.historical ? [
        ...(this.timing?.arrivals || []),
        ...(this.timing?.departures || []),
      ].filter(
        (r) =>
          !r.cancelled && r.id &&
          r.id === current.id &&
          r.callsign === current.callsign &&
          r.origin &&
          r.destination,
      ) : [];
    const route = routes.length === 1 ? routes[0] : null;
    const selected = current && !current.historical ? {
      ...current,
      matchedRoute: !!route,
      origin: route ? route.origin : current.origin,
      destination: route ? route.destination : current.destination,
      operator: current.operator || route?.operator,
      airline: current.airline || route?.airline,
      booking_code: current.booking_code || route?.flight,
      trend: changes(current, this.previous.get(current.id), d.radar_interval_seconds),
    } : current;
    const uncertain = d.uncertain_count ?? this.planes.filter((p) => p.uncertain).length;
    const fr24 =
      this.icao === "FACT"
        ? "723/cape-town-international-airport"
        : d.iata?.toLowerCase();
    const stats = [
      ["air", "Airborne", this.last[0]?.state, jet(45, 23)],
      [
        "ground",
        "On ground",
        d.ground_count ?? this.planes.filter(match.ground).length,
        icon("ground", 21),
      ],
      [
        "overhead",
        "Overhead",
        d.overhead_count ?? this.planes.filter(match.overhead).length,
        icon("radar", 22),
      ],
      live
        ? ["eta", "Calc. ETA", next ? clock(next.time) : awaiting ? "Awaiting update" : "—", icon("clock", 21)]
        : [
            "delay",
            timing ? "Est. avg delay" : "Avg delay",
            num(timing ? b?.estimated_delay : b?.average_delay, " min"),
            icon("clock", 21),
          ],
    ];
    const filterLabel = {
      air: "Airborne",
      ground: "On ground",
      overhead: "Overhead",
    }[this.filter];
    const projection = this.follow ? projectionSeconds(this.session.points) : undefined;
    this.sock=this.online ? sockLocation(this,plotted,scale) : null;
    const recordedMap=tv && this.director.show && !this.director.liveMap;
    const markers = recordedMap?tvTrack(this,scale):frame ? targets(frame.traffic || [frame], frame.traffic?this.replay.plane:frame.id,
      frame.traffic?airportTrails(this):displayTrails, scale, true, this.view,
      {...this.options, vectors:false, headings:false}, this.base) :
      this.online ? targets(plotted, current?.id, displayTrails, scale,
        this.labels, this.view, {...this.options, projection, sock:this.sock}, this.base) : "";
    const scope = this.online || frame || recordedMap
      ? `<div class="plot"><svg class="map" viewBox="0 0 600 500" role="group" aria-label="North-up airport radar">
       <g class="world">${this.base.svg}
       ${recordedMap?"":modelMap(this,scale,fieldFrame)}
       ${!recordedMap && this.options.weather && this.options.rain && !this.browsingWeather ? `<foreignObject x="0" y="0" width="600" height="500" pointer-events="none"><canvas class="rain-canvas" width="600" height="500" style="opacity:${this.opacity/100}"></canvas></foreignObject>` : ""}
       ${this.options.rings ? `<g class="rings">${grid(range)}</g>` : ""}
       ${recordedMap?"":station(this)}
       ${pathOverview(this,scale)}${exitMarker(this,scale)}
       ${markers}${(this.estimatePosition || this.director?.tv) && this.follow && !frame?`<g class="position-estimate" data-scale="${scale}" pointer-events="none" stroke="#ffd28a" stroke-width="2" fill="none"></g>`:""}</g></svg>
       ${tv ? "" : wide ? this.session ? compactFollow(this,selected) : scopeInfo(selected) : miniPanel(this)}
       ${frame ? `<span class="forecast replay-mark">${frame.traffic ? "Airport replay · Scan time" : this.replay.points.length===1 ? "Recorded position" : "Replay"} · ${clock(frame.observed,true)} SAST</span>` :
         markers.includes("data-follow-vector") ? `<span class="forecast" data-estimate>○ Est. · ${projection === 30 ? "15 / 30s" : "15 / 30 / 60s"}</span>` :
         markers.includes('class="vector"') ? `<span class="forecast">○ Predicted · up to 60s</span>` : ""}
       <div class="range">${icon("radar", 15)} ${this.away?esc(d.iata)+" · ":""}${+range.toFixed(1)} km</div>
       ${wide?this.displayTools():""}
       ${journeyStage(this)}${directorBadge(this)}
       <div class="maptools">
         ${this.replay?"":`<button data-action="live-director" aria-label="Automatic airport director" title="Automatic airport director · Follow arrivals and departures" aria-pressed="${!!this.director}"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="14" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 8L13 12L7 16ZM17 9L22 6V18L17 15Z" fill="currentColor"/></svg></button>`}
         <button data-action="layers" aria-label="Radar layers and colour key" title="Radar layers and colour key" aria-expanded="${this.layers}">${icon("layers")}</button>
         <button data-action="labels" aria-label="Aircraft labels" title="Aircraft labels" aria-pressed="${this.labels}">${icon("labels")}</button>
         <button data-action="fullscreen" aria-label="${wide ? "Exit fullscreen" : "Fullscreen radar"}" title="${wide ? "Exit fullscreen" : "Fullscreen radar"}">${icon(wide ? "shrink" : "fullscreen")}</button>
         <button data-action="expanded" aria-label="${this.expanded ? "Restore layout" : "Expand radar"}" title="${this.expanded ? "Restore layout" : "Expand radar"}">${icon(this.expanded ? "split" : "widen")}</button>
       </div>
       ${this.layers ? `<div class="layers">
         <div class="appearance-fields">${appearanceFields(this.appearance || this.options,true)}
           <button data-action="appearance-reset">Use card settings</button></div>
         ${weatherLayers(this)}
         <b class="wx-title">Radar</b>
         ${Object.entries({ runways:"Runways", extensions:"10 km lines", home:"HA home", history:"Last seen", altitudes:"Altitude", headings:"Track lines", vectors:"Predictions" })
           .map(([key, label]) => `<label><input type="checkbox" data-layer="${key}" ${this.options[key] ? "checked" : ""}
           ${key === "extensions" && !this.options.runways ? "disabled" : ""}>${label}</label>`).join("")}
         ${this.options.vectors ? "<small>Hollow dot = estimate. Follow ticks at 15, 30 and 60s. The widening halo shows uncertainty, not a probability. Turns limit predictions to 30s. Amber marks a possible radar exit if course holds.</small>" : ""}
         <small>◎ Track unknown</small>
         ${Object.entries(palette).map(([k,[name]]) => `<span><i style="background:${colours[k]}"></i>${name}</span>`).join("")}
         ${this.options.home && !home ? "<small>Home coordinates unavailable</small>" : ""}
       </div>` : ""}
       <div class="zoom">
         <button aria-label="Zoom out" data-zoom=".5" ${this.zoom === 1 ? "disabled" : ""}>${icon("minus")}</button>
         <button aria-label="Reset zoom" data-action="reset" title="Reset zoom">${+this.zoom.toFixed(1)}×</button>
         <button aria-label="Zoom in" data-zoom="2" ${this.zoom === 8 ? "disabled" : ""}>${icon("plus")}</button>
       </div>
       ${frame ? "" :
         this.lost ? '<button class="clear" data-action="stop-follow">Stop following</button>' :
         current && !current.historical ? `<button class="clear" data-action="follow" data-plane="${esc(current.id)}" aria-pressed="${!!this.follow}" title="${this.follow ? "Stop following" : "Follow"} ${esc(displayName(current))}">${icon("radar", 15)} ${this.follow ? "Following" : "Follow"}</button>` : ""}
       </div><div class="wx-hud">${stationBadge(this)}${rainControls(this)}${modelLegend(this,fieldFrame,scale)}${wide?outlook:""}</div>`
      : empty(radarMessage, radarDetail, "warning") +
        (wide ? '<button class="clear" data-action="fullscreen">Exit fullscreen</button>' : "");
    const boardRows = (live ? this.movements : b)?.[this.tab]?.filter(find);
    const recentArrivals = this.tab === "arrivals" && (live || timing);
    const pastRows = history
      .filter((p) => traffic || (recentArrivals && ["final", "likely"].includes(p.approach)))
      .map((p) => lastPosition(p)).join("");
    let rows;
    if (live && !this.online) {
      rows = empty(radarMessage, radarDetail, "warning");
    } else if (this.query && (traffic ? planes : boardRows)?.length === 0 && !pastRows) {
      rows = empty("No matching flights", "Try a flight number, registration, airline or route.");
    } else if (traffic) {
      rows = planes.map((p) => trafficRow(p, current)).join("") + pastRows ||
        empty("No aircraft in view", filterLabel || this.category !== "all"
          ? "Clear the filter to see all traffic."
          : "The list updates with the next radar report.");
    } else if (pastRows && boardRows?.length === 0) {
      rows = pastRows;
    } else if (live) {
      rows = liveBoard(boardRows, this.tab, this.planes) + pastRows;
    } else if (timing) {
      const filtered = b && { ...b, [this.tab]: boardRows };
      rows = pastRows + timetable(filtered, this.tab, this.planes, this.openFlight);
    } else {
      rows = b ? schedule(boardRows) : empty("FlightAware unavailable", "", "warning");
    }
    const wind = w?.wind === "VRB" ? "VRB" : num(w?.wind, "°");
    const link = (url, text) =>
      `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${text} ${icon("link", 12)}</a>`;
    const tabCount = traffic
      ? this.category === "history" ? history.length : planes.length
      : boardRows?.length;
    const markup = `
      <header>
        ${this.missingIcon ? icon("radar", 42) : `<img alt="" width="50" height="50" src="${mark}">`}
        ${airportPicker(this,d)}
        <button class="display-settings" data-action="appearance" title="Appearance and layout" aria-label="Appearance and layout" aria-expanded="${!!this.showDisplay}">
          <svg viewBox="0 0 24 24" width="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 7h4m6 0h8M3 17h9m6 0h3"/><circle cx="10" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>
        </button>
        ${this.preview ? "" : `<button class="watch-list" aria-label="My flight alerts" title="My flight alerts" data-watch="">${icon("bell", 18)}</button>`}
        <div class="time">
          <span class="signal ${this.online ? "mint" : "amber"}"><i></i>${this.online ? "RADAR" : limited ? "RATE LIMIT" : message ? "QUICK VIEW" : "OFFLINE"}</span>
          <span>${this.online ? clock(d.updated, true) + " SAST" : limited ? clock(until) + " SAST" :
            this.preview ? Number.isFinite(this.preview.next) ? "Retry " + clock(this.preview.next) : "Loading…" : "Retrying"}</span>
        </div>
      </header>
      ${upgradeNotice(this,status.integration_version)}
      ${this.showDisplay && !this.layers?`<div class="appearance-fields display-bar">
        ${appearanceFields(this.appearance || this.options,true)}
        <div class="display-actions">${this.options.stats?`<button data-action="collapse-stats" aria-expanded="${!this.hideStats}">${this.hideStats?"Show":"Hide"} traffic totals</button>`:""}
        <button data-action="appearance-reset">Use card settings</button>
        <button data-action="appearance">Done</button></div>
      </div>`:""}
      ${this.online ? `<div class="freshness">${radarAge(d.updated, d.radar_interval_seconds)}</div>` : ""}
      ${toolbar(this)}
      ${awayBar(this)}
      ${this.quotaBar(status, limited)}
      ${
        this.options.stats && !this.hideStats
          ? `<section class="stats" aria-label="Traffic filters and timing">
        ${stats
          .map(([key, label, value, mark]) => {
            const filter = !!match[key];
            const enabled = key === "delay" || this.online;
            return `<button data-action="${key}" class="${key}${key === "eta" && awaiting ? " pending" : ""}" ${key === "delay" || !enabled ? "disabled" : ""} ${filter ? `aria-pressed="${this.filter === key}"` : ""} title="${filter ? "Filter by " + label.toLowerCase() : live ? "View arrivals" : "Average delay"}">
            <span>${mark}</span><div><small>${label}</small><strong>${enabled ? esc(value) : "—"}</strong></div>
          </button>`;
          })
          .join("")}
      </section>`
          : ""
      }
      <main class="${this.expanded ? "expanded" : ""}${this.session ? " following" : ""}">
        <div class="chart">${divider(this,"width")}<div class="scope">${scope}</div>
          ${activity?`<button class="runway-now" data-action="operations" title="View runway operations">
            <b>Est. RWY ${esc(activity.end)} · ${activity.n===1?"Low":activity.n===activity.total?"Consistent":"Mixed"} confidence</b>
            <small>${activity.inbound} on approach · ${activity.n-activity.inbound} recent movements · ${activity.n}/${activity.total} aligned · Unconfirmed ›</small></button>`:""}
          ${!wide && !this.session && this.endedFlight || ""}
          ${wide ? "" : timeline(this)+outlook}
          ${frame ? "" : details(selected, this.detail, home, this.timing?.places)}
          ${!this.session && selected && !selected.historical?localWind(this,{x:selected.east_km,y:selected.north_km,alt:selected.altitude_ft,ground:selected.ground,uncertain:selected.uncertain}):""}
          ${frame ? "" : starButton(this,current)}
          ${!frame && current?.registration && !current.historical && !this.session?`<button class="type-edit" data-action="edit-type" data-plane="${esc(current.id)}">${current.corrected?"Local type · "+esc(current.aircraft_type):"Correct type"}</button>`:""}
          ${!this.preview && !frame && current && !current.historical && air(current) ? `<button class="watch" data-watch="${esc("traffic|" + current.id + "|" + current.callsign)}">${icon("bell", 16)} Watch ${esc(displayName(current))}</button>` : ""}
        </div>
        ${wide && this.session?.airport ? "" : followPanel(this, selected, home)}
        <aside>
          <nav aria-label="Flight boards">${["traffic", "arrivals", "departures"].map((t) => `<button data-tab="${t}" aria-pressed="${t === this.tab}">${t}${t === this.tab && tabCount != null && (this.online || !live) ? `<span>${tabCount}</span>` : ""}</button>`).join("")}</nav>
          ${
            !traffic && (d.board_enabled || this.hasTiming)
              ? `<div class="modes">
            <button data-mode="live" aria-pressed="${live}">Live radar</button>
            ${this.hasTiming ? `<button data-mode="timing" aria-pressed="${timing}">Timetable</button>` : ""}
            ${d.board_enabled ? `<button data-mode="schedule" aria-pressed="${this.mode === "schedule"}">FlightAware</button>` : ""}
          </div>`
              : ""
          }
          ${traffic ? `<div class="filters">
            <select class="category" aria-label="Traffic category">
              ${Object.entries(categories).map(([key,name]) =>
                `<option value="${key}" ${key === this.category ? "selected" : ""}>${name}</option>`).join("")}
            </select>
            ${filterLabel || this.category !== "all" ? `<button data-action="all">${filterLabel || "Clear filter"} ×</button>` :
              this.online ? `<button class="uncertain-count" data-action="uncertain" title="Low, slow or incomplete reports">Uncertain · ${uncertain}</button>` : ""}
          </div>` : ""}
          <div class="search">
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="M15 15L21 21"/></svg>
            <input type="search" value="${esc(this.query)}" placeholder="Search flights, aircraft or routes" aria-label="Search flights" autocomplete="off" spellcheck="false">
            <button data-action="clear-search" aria-label="Clear search" ${this.query ? "" : "hidden"}>×</button>
          </div>
          <div class="list">${rows}</div>
          ${!traffic && live ? `<small class="stamp">${icon("radar", 14)} Radar estimates · SAST · 20 min history</small>` : !traffic && b ? `<small class="stamp">${timing ? esc(b.source) : "FlightAware"} · ${clock(b.updated)} SAST</small>` : ""}
          ${this.session?divider(this,"board"):""}
        </aside>
      </main>
      ${
        !this.options.weather
          ? ""
          : w
            ? `<button class="weather" data-action="metar" aria-expanded="${this.metar}" title="View METAR">
        <span>${icon("weather", 22)}<b>${num(w.temperature_c, " °C")}</b> ${w.category || w.sky ? `<em>${esc(w.category || w.sky)}</em>` : ""}</span>
        <span>${icon("wind", 20)} ${wind} <b>${num(w.speed_kt, " kt")}</b></span>
        <span><span class="wide">METAR</span> ${clock(w.observed)} ${icon("chevron", 15)}</span>
      </button>${this.metar ? weatherDetails(this.icao,w) : ""}`
            : `<div class="weather">${icon("weather")} METAR unavailable</div>`
      }
      <footer>
        ${this.options.links ? `<div class="links">${acsa ? link(acsa, "ACSA flights") : ""}${fr24 ? link("https://www.flightradar24.com/data/airports/" + fr24, "Delay index") : ""}${link("https://www.flightaware.com/live/airport/" + encodeURIComponent(this.icao), "FlightAware")}</div>` : ""}
        <small class="credit">${esc(d.attribution || "Radar offline")} · NOAA AWC · Natural Earth · USGS / NOAA${d.truncated ? " · Partial coverage" : ""}</small>
      </footer>`;
    const template = document.createElement("template");
    template.innerHTML = markup;
    // Keep the input, caret and mobile keyboard intact while typing.
    if (searching) {
      for (const selector of [".chart", "nav", ".list", ".search button"])
        root.querySelector(selector).replaceWith(template.content.querySelector(selector));
    } else {
      // Keep the styled HA shell connected throughout the update.
      this.shell.replaceChildren(template.content);
      profileVisits(this);
    }
    const instruments=root.querySelector(".instrument-body");
    for (const [selector,top] of vertical) {
      const pane=root.querySelector(selector);
      if (pane && top) pane.scrollTop=top;
    }
    if (instruments) instruments.scrollTop=instrumentScroll;
    const risks=root.querySelector(".risk-strip");
    if (risks) {
      risks.scrollLeft=riskScroll;
      const active=risks.querySelector('[aria-pressed=true]');
      if (active && oldOffset!==String(this.modelHour)) {
        const box=active.getBoundingClientRect(), viewport=risks.getBoundingClientRect();
        if (box.left<viewport.left || box.right>viewport.right) risks.scrollLeft+=box.left-viewport.left;
      }
    }
    const strip=root.querySelector(".outlook-strip");
    if (strip) {
      strip.scrollLeft=outlookScroll;
      const selected=strip.querySelector('[aria-pressed=true]');
      if (selected && (oldOffset!==selected.dataset.offset || this.reveal || wasInMap!==wide || previousWidth!==strip.clientWidth)) {
        const box=selected.getBoundingClientRect(), viewport=strip.getBoundingClientRect();
        if (box.left<viewport.left || box.right>viewport.right)
          strip.scrollLeft+=box.left-viewport.left+(box.width-viewport.width)/2;
      }
    }
    const panel=root.querySelector(".wx-hud");
    if (panel && wide) panel.scrollTop=hudScroll;
    if (!wide && !this.replay?.journey && (frame || this.modelOpen)) {
      const hud=root.querySelector(".wx-hud");
      const hudHeight=hud && getComputedStyle(hud).position==="static"?hud.offsetHeight:0;
      const controls=root.querySelector(".chart>.timeline")?.offsetHeight || 0;
      root.querySelector(".map").style.maxHeight="max(220px, calc(100dvh - "+(80+controls+hudHeight)+"px))";
    }
    for (const [el, top] of positions) {
      if (el.scrollTop !== top) el.scrollTop = top;
    }
    const layers = root.querySelector(".layers");
    if (layers && layerScroll) layers.scrollTop = layerScroll;
    const list = root.querySelector(".list");
    const section = this.tab + this.mode + this.filter + this.query;
    if (this.previousTab === section) list.scrollTop = scroll;
    this.previousTab = section;
    drawRain(this, scale);
    drawField(this,fieldFrame,scale,cloudTransition(this,fieldFrame));
    refreshModel(this);
    if (this.director) animateDirector(this);
    if (wide) positionPanel(this);
    const deck=root.querySelector(".cockpit-panel"),optionsRow=root.querySelector(".play-options");
    if (deck) deck.scrollTop=this.minimalDeck?0:deckScroll;
    if (optionsRow) optionsRow.scrollLeft=optionScroll;
    settleCamera(this,scale);
    animateReplay(this, scale);
    if (this.lost || this.follow) animateContinuation(this,scale);
    updateEstimate(this);
    if (wide && this.reveal && panel) {
      const target=root.querySelector(this.reveal);
      if (target) {
        const box=target.getBoundingClientRect(),port=panel.getBoundingClientRect();
        if (box.top<port.top || this.reveal===".outlook") panel.scrollTop+=box.top-port.top;
        else if (box.bottom>port.bottom) panel.scrollTop+=box.bottom-port.bottom;
      }
    }
    if (this.reveal && !wide && (this.reveal===".outlook" ? this.model?.frames : root.querySelector(this.reveal))) {
      const panel=root.querySelector(this.reveal===".outlook"?".outlook":".wx-hud");
      panel?.scrollIntoView({block:"nearest"});
      this.reveal=null;
    } else if (wide || frame || this.model?.frames?.length===0) this.reveal=null;
    this.labelObserver.disconnect();
    if (root.querySelector(".model-labels > *,.wx-hud:not(:empty)")) {
      for (const el of root.querySelectorAll(".map,.wx-hud,.compact-follow"))
        this.labelObserver.observe(el);
      avoidWeatherPanel(root);
    }
    if (searching || focus?.isConnected) return;
    if (focus?.matches(".name select")) {
      root.querySelector(".name select")?.focus({preventScroll:true});
    } else if (focus?.matches("[data-tv-seek]")) {
      root.querySelector("[data-tv-seek]")?.focus({preventScroll:true});
    } else if (focus?.matches("[data-timeline],[data-journey],[data-clip-position]")) {
      root.querySelector(".timeline input")?.focus({preventScroll:true});
    } else if (focus?.matches(".search input")) {
      const input = root.querySelector(".search input");
      input.focus({ preventScroll: true });
      input.setSelectionRange(focus.selectionStart, focus.selectionEnd);
    } else if (focus) {
      const replacement = [...root.querySelectorAll("button,.target")].find(
        (el) =>
          el.tagName === focus.tagName &&
          JSON.stringify(el.dataset) === JSON.stringify(focus.dataset),
      );
      replacement?.focus({ preventScroll: true });
    }
  }
}
if (!customElements.get("airport-traffic-za")) {
  customElements.define("airport-traffic-za", AirportTrafficZA);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "airport-traffic-za",
    name: "Airport Traffic ZA",
    preview: true,
    getEntitySuggestion: (hass, entityId) =>
      isAirport(hass.states[entityId])
        ? { config: { type: "custom:airport-traffic-za", entity: entityId } }
        : null,
    description:
      "Choose a South African airport and customise the radar, weather and flight boards.",
  });
}
