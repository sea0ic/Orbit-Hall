import { useState, useEffect, useRef, useCallback } from 'react';
import PlanetariumMap from './components/Planetariummap';
import SearchBar from './components/Searchbar';
import LocationPanel from './components/Locationpanel';
import WeatherPanel from './components/Weatherpanel';
import TimeControls from './components/TimeControl';
import TimeRewind from './components/TimeRewind';
import { useTimeRewind } from './utils/useTimeRewind';
import StarDetailsDrawer from './components/StarDetailsDrawer';
import DeepSkyDrawer from './components/DeepSkyDrawer';
import Journal from './components/Journal';
import AuthModal from './components/AuthModal';
import { useAuth } from './utils/useAuth';
import { useJournal } from './utils/useJournal';
import { supabase } from './lib/supabase';
import EntriesPage from './components/EntriesPage';
import LoresPage from './components/LoresPage';
import UserMenu from './components/UserMenu';
import ProfileSettings from './components/ProfileSettings';
import MoonPanel from './components/MoonPanel';
import TonightHighlights from './components/TonightHighlights';
import LayerControls, { DEFAULT_LAYERS } from './components/LayerControls';
import { j2000ToHorizon } from './utils/skyCalculations';
import { computePlanetPositions } from './utils/planetCalculations';
import './App.css';

const LOCATION_KEY = 'nsj_location';
const DEFAULT_LOC  = { name:'London, GB', lat:51.5074, lon:-0.1278 };
const LAYERS_KEY   = 'nsj_layers';

export default function App() {
  const [location, setLocation] = useState(()=>{
    try{const s=localStorage.getItem(LOCATION_KEY);return s?JSON.parse(s):DEFAULT_LOC;}catch{return DEFAULT_LOC;}
  });
  const [observingTime, setObservingTime] = useState(new Date());
  const [isNowMode, setIsNowMode]         = useState(true);

  const [selectedStar,    setSelectedStar]    = useState(null);
  const [selectedPlanet,  setSelectedPlanet]  = useState(null);
  const [selectedDSO,     setSelectedDSO]     = useState(null);
  const [targetStar,      setTargetStar]      = useState(null);

  const [uiVisible,  setUiVisible]  = useState(true);
  const [showAuth,   setShowAuth]   = useState(false);
  const [showReset,  setShowReset]  = useState(false);
  const [showLayers, setShowLayers] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showEntries, setShowEntries] = useState(() => window.location.hash === '#/entries');
  const [showLores, setShowLores]     = useState(() => window.location.hash === '#/lores');
  const journalRef = useRef(null);

  const [layers, setLayers] = useState(()=>{
    try{
      const s=localStorage.getItem(LAYERS_KEY);
      if(!s)return DEFAULT_LAYERS;
      const saved=JSON.parse(s);
      delete saved.redMode;
      return {...DEFAULT_LAYERS,...saved};
    }catch{return DEFAULT_LAYERS;}
  });

  const { user, signOut, refresh } = useAuth();
  const journal = useJournal(user?.id);
  const mapRef = useRef(null);

  useEffect(() => {
    const onHash = () => {
      setShowEntries(window.location.hash === '#/entries');
      setShowLores(window.location.hash === '#/lores');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const clearHash = () => history.replaceState(null, '', window.location.pathname + window.location.search);
  const openEntries = () => {
    window.location.hash = '#/entries';
    setShowEntries(true);
    setShowLores(false);
  };
  const closeEntries = () => {
    clearHash();
    setShowEntries(false);
  };
  const openLores = () => {
    window.location.hash = '#/lores';
    setShowLores(true);
    setShowEntries(false);
  };
  const closeLores = () => {
    clearHash();
    setShowLores(false);
  };

  // Open the reset-password screen when a recovery link is followed
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') { setShowReset(true); setShowAuth(false); }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Persist layers
  useEffect(()=>{ localStorage.setItem(LAYERS_KEY, JSON.stringify(layers)); },[layers]);

  // Live clock
  useEffect(()=>{
    if(!isNowMode)return;
    const t=setInterval(()=>setObservingTime(new Date()),60000);
    return()=>clearInterval(t);
  },[isNowMode]);

  const drawerOpen = !!(selectedStar || selectedPlanet || selectedDSO);

  const pauseRewindRef = useRef(()=>{});
  const handleTimeChange = useCallback((date, fromRewind = false)=>{
    if(!fromRewind) pauseRewindRef.current();
    setObservingTime(date);
    setIsNowMode(!fromRewind && Math.abs(date-Date.now())<90000);
  },[]);

  const rewind = useTimeRewind(observingTime, handleTimeChange);
  const { togglePlay: toggleRewind, setDirection: setRewindDirection, setPlaying: setRewindPlaying } = rewind;
  useEffect(() => { pauseRewindRef.current = () => setRewindPlaying(false); }, [setRewindPlaying]);

  const handleSelectStar = useCallback(star=>{
    if(!star){setSelectedStar(null);return;}
    const hor=j2000ToHorizon(star.ra,star.dec,location?.lat??51.5,location?.lon??0,observingTime);
    setSelectedStar(hor?{...star,...hor}:star);
    setSelectedPlanet(null);setSelectedDSO(null);
  },[location,observingTime]);

  const handleSelectPlanet = useCallback(planet=>{
    setSelectedPlanet(planet||null);
    if(planet){setSelectedStar(null);setSelectedDSO(null);}
  },[]);

  const handleSelectDSO = useCallback(dso=>{
    if(!dso){setSelectedDSO(null);return;}
    const hor=j2000ToHorizon(dso.ra,dso.dec,location?.lat??51.5,location?.lon??0,observingTime);
    setSelectedDSO(hor?{...dso,...hor}:dso);
    setSelectedStar(null);setSelectedPlanet(null);
  },[location,observingTime]);

  const handleSearchSelect = useCallback(item=>{
    const lat=location?.lat??51.5,lon=location?.lon??0;
    if(item.type==='star'){
      const star=item.data;
      const hor=j2000ToHorizon(star.ra,star.dec,lat,lon,observingTime);
      setSelectedStar(hor?{...star,...hor}:star);setSelectedPlanet(null);setSelectedDSO(null);
      setTargetStar(star);
    } else if(item.type==='planet'){
      try{
        const planets=computePlanetPositions(lat,lon,observingTime);
        const found=planets.find(p=>p.id===item.id);
        if(found){setSelectedPlanet(found);setSelectedStar(null);setSelectedDSO(null);setTargetStar({ra:found.ra,dec:found.dec,id:found.id,name:found.name});}
      }catch{}
    } else if(item.type==='dso'){
      const dso=item.data;
      const hor=j2000ToHorizon(dso.ra,dso.dec,lat,lon,observingTime);
      setSelectedDSO(hor?{...dso,...hor}:dso);setSelectedStar(null);setSelectedPlanet(null);
      setTargetStar({ra:dso.ra,dec:dso.dec,id:dso.id,name:dso.name});
    } else if(item.type==='constellation'){
      import('./data/stars').then(({STARS})=>{
        const con=item.data;if(!con.lines?.length)return;
        const star=STARS.find(s=>s.id===con.lines[0][0]);
        if(star){setTargetStar({...star,_conTarget:true});setSelectedStar(null);setSelectedPlanet(null);setSelectedDSO(null);}
      });
    }
  },[location,observingTime]);

  const handleTargetReached = useCallback(()=>setTargetStar(null),[]);

  const handleCloseDrawer = useCallback(()=>{
    setSelectedStar(null);setSelectedPlanet(null);setSelectedDSO(null);
  },[]);

  const handleLocationChange = useCallback(loc=>{
    setLocation(loc);localStorage.setItem(LOCATION_KEY,JSON.stringify(loc));
  },[]);

  // Keyboard shortcuts
  useEffect(()=>{
    const h=e=>{
      if(e.target.closest('input,textarea,select,button'))return;
      if(e.key==='h')setUiVisible(v=>!v);
      if(e.key==='Escape'){handleCloseDrawer();setShowLayers(false);}
      if(e.key==='l')setShowLayers(v=>!v);
      if(e.key===' '){e.preventDefault();toggleRewind();}
      if(e.key==='r'||e.key==='R')setRewindDirection(d=>-d);
    };
    window.addEventListener('keydown',h);
    return()=>window.removeEventListener('keydown',h);
  },[handleCloseDrawer,toggleRewind,setRewindDirection]);

  return(
    <div className="app-root">

      {/* Sky canvas */}
      <PlanetariumMap
        ref={mapRef}
        location={location}
        observingTime={observingTime}
        isNowMode={isNowMode}
        selectedStar={selectedStar}
        selectedPlanet={selectedPlanet}
        selectedDSO={selectedDSO}
        onSelectStar={handleSelectStar}
        onSelectPlanet={handleSelectPlanet}
        onSelectDSO={handleSelectDSO}
        targetStar={targetStar}
        onTargetReached={handleTargetReached}
        layers={layers}
      />

      {/* Top bar */}
      <header className="top-bar">
        <div className="brand">
          <BrandMark/>
          <span className="brand-name">Orbit HALL</span>
        </div>
        <SearchBar
          onSelectResult={handleSearchSelect}
          onToggleUI={()=>setUiVisible(v=>!v)}
          uiVisible={uiVisible}
        />
        <div className="auth-area" style={{display:'flex',alignItems:'center',gap:8}}>
          {/* Layer toggle */}
          <button onClick={()=>setShowLayers(v=>!v)} title="Sky Layers (L)"
            style={{
              height:32, borderRadius:7,
              background:showLayers?'rgba(255,255,255,0.136)':'rgba(16,16,16,0.82)',
              border:`1px solid ${showLayers?'rgba(255,255,255,0.294)':'rgba(255,255,255,0.189)'}`,
              backdropFilter:'blur(14px)',
              cursor:'pointer', color:showLayers?'#e4e4e4':'#a6a6a6',
              padding:'0 11px', fontSize:'12px', fontWeight:500,
              display:'flex', alignItems:'center', gap:6,
              transition:'all 160ms', whiteSpace:'nowrap',
            }}>
            <LayersIcon/> Layers
          </button>

          {user?(
            <UserMenu
              user={user}
              onOpenProfile={() => setShowProfile(true)}
              onOpenEntries={openEntries}
              onSignOut={signOut}
            />
          ):(
            <button onClick={()=>setShowAuth(true)} style={accentBtn}>Sign in</button>
          )}
        </div>
      </header>

      {/* Layer controls panel — top right below header */}
      {showLayers&&(
        <div style={{position:'fixed',top:56,right:16,zIndex:150,animation:'panelUp 160ms ease'}}>
          <LayerControls layers={layers} onChange={setLayers}/>
        </div>
      )}

      {/* Floating panels */}
      <div className={`panels-container ${uiVisible?'panels-visible':'panels-hidden'}`}>
        <div className="panels-left">
          <LocationPanel location={location} onLocationChange={handleLocationChange}/>
          <WeatherPanel  location={location}/>
          <MoonPanel     location={location} observingTime={observingTime}/>
        </div>
        <div className="panels-bottom-right">
          <div style={{marginBottom:8,display:'flex',justifyContent:'flex-end'}}>
            <TonightHighlights
              location={location} observingTime={observingTime}
              onSelectStar={handleSelectStar} onSelectPlanet={handleSelectPlanet}
            />
          </div>
          <TimeControls
            observingTime={observingTime} onTimeChange={handleTimeChange}
            onZoomIn={()=>mapRef.current?.zoomIn()}
            onZoomOut={()=>mapRef.current?.zoomOut()}
            onResetView={()=>mapRef.current?.resetView()}
          />
          <div style={{marginBottom:8}}>
            <TimeRewind
              observingTime={observingTime} location={location} isNowMode={isNowMode}
              playing={rewind.playing} direction={rewind.direction}
              speedKey={rewind.speedKey} spanKey={rewind.spanKey}
              windowCenter={rewind.windowCenter}
              onTogglePlay={rewind.togglePlay}
              onSetDirection={rewind.setDirection}
              onSetSpeed={rewind.setSpeedKey}
              onSetSpan={rewind.setSpanKey}
              onScrub={rewind.scrub}
              onPickEvent={rewind.pickEvent}
              onNow={rewind.jumpToNow}
            />
          </div>
          <div style={{display:'flex',justifyContent:'flex-end'}}>
            <button onClick={openLores} title="Myths & stories of the sky" style={{
              height:34, padding:'0 13px', borderRadius:17,
              background:'#000', border:'1px solid rgba(255,255,255,0.28)',
              backdropFilter:'blur(14px)', cursor:'pointer',
              display:'flex', alignItems:'center', gap:7,
              color:'#f2f2f2', fontSize:'12px', fontWeight:600,
              fontFamily:"'Inter', system-ui, sans-serif",
              transition:'all 180ms', whiteSpace:'nowrap',
              boxShadow:'0 4px 16px rgba(16,16,16,0.5)',
            }}>
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <path d="M2.5 2.2h6.3a1.7 1.7 0 0 1 1.7 1.7v7.9H4.2a1.7 1.7 0 0 1-1.7-1.7z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/>
                <path d="M4.2 9.4h6.3M4.5 4.5h4M4.5 6.6h3" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/>
              </svg>
              Lores
            </button>
          </div>
          <div style={{marginTop:8,display:'flex',justifyContent:'flex-end',position:'relative'}}>
            <Journal ref={journalRef} location={location} observingTime={observingTime} user={user} journal={journal}/>
          </div>
        </div>
      </div>

      {rewind.playing && rewind.direction < 0 && (
        <div style={{
          position:'fixed', inset:0, zIndex:5, pointerEvents:'none',
          background:'radial-gradient(ellipse at center, transparent 58%, rgba(144,144,200,0.085) 100%)',
          animation:'konshuPulse 3.2s ease-in-out infinite',
        }}>
          <style>{`@keyframes konshuPulse{0%,100%{opacity:.45}50%{opacity:1}}`}</style>
        </div>
      )}

      {/* Eye toggle */}
      <button onClick={()=>setUiVisible(v=>!v)} title={uiVisible?'Hide controls (H)':'Show controls (H)'}
        className={`eye-toggle ${uiVisible?'eye-open':'eye-closed'}`}>
        {uiVisible?<EyeOpen/>:<EyeClosed/>}
      </button>

      {/* Star / planet details */}
      {drawerOpen&&!selectedDSO&&(
        <StarDetailsDrawer star={selectedStar} planet={selectedPlanet} onClose={handleCloseDrawer}/>
      )}

      {/* Deep-sky details */}
      {drawerOpen&&selectedDSO&&(
        <DeepSkyDrawer object={selectedDSO} onClose={handleCloseDrawer}/>
      )}

      {/* Auth modal */}
      {(showAuth || showReset)&&<AuthModal
        initialMode={showReset ? 'reset' : 'signin'}
        onClose={()=>{ setShowAuth(false); setShowReset(false); }}
        onAuth={()=>refresh()}
      />}

      {/* Profile settings */}
      {showProfile&&user&&<ProfileSettings user={user} onClose={()=>setShowProfile(false)} onUpdated={refresh}/>}

      {/* Entries page */}
      {showEntries&&<EntriesPage
        user={user} journal={journal} onClose={closeEntries}
        location={location} observingTime={observingTime}
      />}

      {/* Lores page */}
      {showLores&&<LoresPage onClose={closeLores}/>}

      {/* First-visit hint */}
      <OnboardHint/>
    </div>
  );
}

function BrandMark(){return(<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><circle cx="11" cy="11" r="9.5" stroke="rgba(255,255,255,0.105)" strokeWidth="1"/><circle cx="11" cy="11" r="6" stroke="rgba(255,255,255,0.232)" strokeWidth="1"/><circle cx="11" cy="11" r="2.4" fill="#e4e4e4"/><circle cx="11" cy="11" r="2.4" fill="url(#bm)" opacity=".7"/><circle cx="4.5" cy="4.5" r=".9" fill="#c8d8f8" opacity=".85"/><circle cx="17" cy="4" r=".6" fill="#c8d8f8" opacity=".65"/><circle cx="15" cy="16.5" r=".75" fill="#c8d8f8" opacity=".75"/><circle cx="3.5" cy="14" r=".5" fill="#c8d8f8" opacity=".55"/><circle cx="18" cy="12" r=".5" fill="#c8d8f8" opacity=".5"/><defs><radialGradient id="bm" cx="40%" cy="35%" r="60%"><stop offset="0%" stopColor="#fff" stopOpacity=".9"/><stop offset="100%" stopColor="#e4e4e4" stopOpacity="0"/></radialGradient></defs></svg>);}
const EyeOpen=()=>(<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><ellipse cx="8" cy="8" rx="6.5" ry="4" stroke="currentColor" strokeWidth="1.3"/><circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.3"/></svg>);
const EyeClosed=()=>(<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 8s2-4 6-4 6 4 6 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/><path d="M3 11l1.5-2M13 11l-1.5-2M8 12v-2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg>);
const LayersIcon=()=>(<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1.5l5.5 3L7 7.5 1.5 4.5z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/><path d="M1.5 7.5l5.5 3 5.5-3" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/></svg>);

function OnboardHint(){
  const[show,setShow]=useState(()=>!localStorage.getItem('nsj_hinted'));
  useEffect(()=>{if(!show)return;const t=setTimeout(()=>{setShow(false);localStorage.setItem('nsj_hinted','1');},6000);return()=>clearTimeout(t);},[show]);
  if(!show)return null;
  return(<div style={{position:'fixed',bottom:28,left:'50%',transform:'translateX(-50%)',background:'rgba(16,16,16,.9)',border:'1px solid rgba(255,255,255,0.147)',borderRadius:24,padding:'8px 20px',backdropFilter:'blur(12px)',color:'rgba(255,255,255,0.45)',fontSize:'12px',pointerEvents:'none',display:'flex',gap:20,alignItems:'center',zIndex:50,animation:'fadeSlideUp 400ms ease',whiteSpace:'nowrap'}}>
    <span>🖱 Drag to pan</span><span>⚲ Scroll to zoom</span><span>★ Click to inspect</span>
    <style>{`@keyframes fadeSlideUp{from{opacity:0;transform:translateX(-50%) translateY(10px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}`}</style>
  </div>);
}

const accentBtn={background:'rgba(255,255,255,0.105)',border:'1px solid rgba(255,255,255,0.232)',borderRadius:6,padding:'5px 14px',color:'#e4e4e4',cursor:'pointer',fontSize:'12px',fontWeight:500,transition:'all 160ms'};