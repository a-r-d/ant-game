// A lightweight entry page. Only opening an expedition starts a simulation.
function deepJourneys(){
  const sprig=document.querySelector('.sprig').outerHTML;
  const arrow='<svg class="journeyArrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
  document.title='Colony expeditions · Leafcutters';
  document.body.className='journeys';
  document.body.innerHTML=`
    <main id="journeys" aria-labelledby="journeyTitle">
      <div class="journeyBar">
        <div>${sprig} Leafcutters</div>
        <a href="?" id="journeyForest">${arrow} Creek crossing</a>
      </div>
      <div class="journeyHeading">
        <h1 id="journeyTitle">Colony expeditions</h1>
        <button id="journeyAlbum">Archive</button>
        <a hidden id="journeyResume" href="?deep=resume">Resume expedition <time></time>${arrow}</a>
        <span hidden id="journeyNotice"></span>
      </div>
      <div class="journeyGrid">
        <a id="journeyCity" href="?deep=city&amp;pantry=0&amp;minims=0&amp;bypass&amp;shoots=0&amp;projects&amp;strata">
          <img src="__JOURNEY_STRATA__" alt="">
          <span class="journeyType">Forest settlement</span>
          <div><h2>Run one colony</h2><p>Direct 6,000 workers. Build nursery pantries, raise specialist nurses and bring in food through two storms.</p></div>${arrow}
        </a>
        <a id="journeyPulse" href="?deep=cistern&amp;start=310&amp;cinema">
          <img src="__JOURNEY_FLIGHT__" alt="">
          <span class="journeyType">Live tour</span>
          <div><h2>A city in motion</h2><p>Fly above the rainforest. Ride with the crew and see six shafts working together.</p></div>${arrow}
        </a>
        <a id="journeyMoon" href="?deep=city&amp;walk=0&amp;to=217&amp;steps=160&amp;sky=night&amp;start=115">
          <img src="__JOURNEY_MOON__" alt="">
          <span class="journeyType">Night walk</span>
          <div><h2>Under the fireflies</h2><p>Walk the Piper trail by moonlight. Tap a leaf carrier to ride back underground.</p></div>${arrow}
        </a>
        <a id="journeyStrata" href="?deep=cistern&amp;start=1550&amp;strata">
          <img src="__JOURNEY_STRATA__" alt="">
          <span class="journeyType">Six shafts</span>
          <div><h2>Through the layers</h2><p>See the whole nest during a downpour. Pick a depth and ride with its workers.</p></div>${arrow}
        </a>
        <a id="journeyNurses" href="?deep=city&amp;minims&amp;start=20&amp;3d">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="10" cy="18" rx="6" ry="10"/><ellipse cx="23" cy="11" rx="5" ry="8"/><circle cx="24" cy="25" r="4"/></svg>
          <span class="journeyType">Brood care</span>
          <div><h2>The smallest workers</h2><p>Raise tiny nurses. Ride with a new adult to the garden and see which brood she feeds.</p></div>${arrow}
        </a>
        <a id="journeyNarrows" href="?deep=city&amp;narrows&amp;pod&amp;start=134&amp;3d&amp;pause">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 27V15Q4 6 14 6H27M10 27V15Q10 12 14 12H27M22 1L28 6L22 11M16 27H27M23 22L28 27L23 32"/></svg>
          <span class="journeyType">Piper bottleneck</span>
          <div><h2>Clear the queue</h2><p>Send outbound foragers around a fallen pod. Follow a cutting through the gap.</p></div>${arrow}
        </a>
        <a id="journeyChallenge" href="?deep=living">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="18" r="12"/><path d="M12 2h8m-4 0v4m0 5v7l5 3"/></svg>
          <div><h2>Before the rain</h2><p>Lead one colony through a 20-minute challenge. Balance digging, food and scouting.</p></div>${arrow}
        </a>
        <a id="journeyHarvest" href="?deep=mature&amp;start=105&amp;3d&amp;pause">
          <img src="__JOURNEY_HARVEST__" alt="">
          <span class="journeyType">6,000 founders</span>
          <div><h2>The fungus harvest</h2><p>Work beside a tender and follow her harvest to a hungry nursery.</p></div>${arrow}
        </a>
        <a id="journeyRoot" href="?deep=queen&amp;root&amp;3d&amp;pause">
          <img src="__JOURNEY_TAPROOT__" alt="">
          <span class="journeyType">Level two</span>
          <div><h2>Inside the taproot</h2><p>Orbit the split wood and walk into the inner west shaft.</p></div>${arrow}
        </a>
        <a id="journeyTrail" href="?deep=queen&amp;walk=0&amp;to=218&amp;start=300">
          <img src="__JOURNEY_FOREST__" alt="">
          <span class="journeyType">Trail walk</span>
          <div><h2>Under the canopy</h2><p>Walk from the nest entrance to the Inga tree.</p></div>${arrow}
        </a>
        <a id="journeyGallery" href="?deep=queen&amp;walk=22&amp;to=23&amp;start=86">
          <img src="__JOURNEY_GALLERY__" alt="">
          <span class="journeyType">Gallery walk</span>
          <div><h2>The crystal nursery</h2><p>Follow a tunnel on level eight, then choose a passage.</p></div>${arrow}
        </a>
        <a id="journeyRenewal" href="?deep=renewal&amp;start=47&amp;3d&amp;pause">
          <img src="__JOURNEY_NURSERY__" alt="">
          <span class="journeyType">Changing shifts</span>
          <div><h2>The next generation</h2><p>Follow a retiring worker’s successor from egg to first job.</p></div>${arrow}
        </a>
        <a id="journeyTour" href="?deep=queen&amp;cinema">
          <img src="__JOURNEY_QUEEN__" alt="">
          <span class="journeyType">Live tour</span>
          <div><h2>From the queen’s chamber</h2><p>Let the camera follow the colony, or stay with one worker.</p></div>${arrow}
        </a>
        <a id="journeyTimber" href="?deep=timber&amp;start=1352&amp;3d&amp;pause">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M2 14h28M4 20c3-10 21-10 24 0M9 5v9m7-9v9m7-9v9M2 25q4-4 7 0t7 0 7 0 7 0"/></svg>
          <div><h2>Bridge the ford</h2><p>Carry twigs to the river and get two stranded lines moving again.</p></div>${arrow}
        </a>
        <a id="journeyEast" href="?deep=east&amp;start=392&amp;3d&amp;pause">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 27V16a13 13 0 0 1 26 0v11h-6V16a7 7 0 0 0-14 0v11zM16 30V15m-4 4 4-4 4 4"/></svg>
          <div><h2>The east entrance</h2><p>Dig up to daylight. Follow a Cassia cutting through the new arch.</p></div>${arrow}
        </a>
        <a id="journeyHighway" href="?deep=highway&amp;start=55&amp;3d&amp;pause">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 28 12 4m16 24L20 4M16 4v4m0 6v4m0 5v5"/></svg>
          <div><h2>Clear the highway</h2><p>Move fallen leaves off the Piper trail and ride the faster route.</p></div>${arrow}
        </a>
        <a id="journeyOverlook" href="?deep=cistern&amp;start=1550&amp;overlook">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M2 16q14-20 28 0-14 20-28 0Z"/><circle cx="16" cy="16" r="5"/></svg>
          <div><h2>Trail overlook</h2><p>Watch the storm rush from above. Pick a worker and follow her home.</p></div>${arrow}
        </a>
        <a id="journeyDivide" href="?deep=catchment&amp;start=1370&amp;3d&amp;pause">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4v24M5 14l11 9 11-9M5 20v-6h6m10 0h6v6"/></svg>
          <div><h2>Two rain trails</h2><p>Divide the rain between two basins and see where the queues build.</p></div>${arrow}
        </a>
        <a id="journeyRain" href="?deep=cistern&amp;start=1441&amp;3d&amp;pause">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C13 9 6 15 6 20a10 10 0 0 0 20 0c0-5-7-11-10-17ZM11 20a5 5 0 0 0 5 5"/></svg>
          <div><h2>Catch the rain</h2><p>Send collectors into the storm and follow a single drop to a fungus garden.</p></div>${arrow}
        </a>
        <a id="journeyPassage" href="?deep=passage&amp;start=94&amp;3d&amp;pause">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M6 3v26M26 3v26M6 17c7-8 13 8 20 0M21 15l5 2-1 5"/></svg>
          <div><h2>The crosscut</h2><p>Dig between two shafts, then follow the first load assigned to the shortcut.</p></div>${arrow}
        </a>
        <a id="journeyRoutes" href="?deep=district&amp;start=7&amp;3d&amp;pause&amp;routes">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M7 8h14a5 5 0 0 1 0 10H10a4 4 0 0 0 0 8h14m-4-4 4 4-4 4"/><circle cx="5" cy="8" r="3"/></svg>
          <div><h2>Supply routes</h2><p>Choose how far workers travel for food and see the route they take.</p></div>${arrow}
        </a>
        <a id="journeyWorks" href="?deep=works&amp;project&amp;start=2&amp;3d&amp;pause">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 26h26M7 26v-9a9 9 0 0 1 18 0v9M12 26v-9a4 4 0 1 1 8 0v9M6 9l-2-2m12-3V1m10 8 2-2"/></svg>
          <div><h2>Dig to level twelve</h2><p>Join the crew clearing a route to a new garden.</p></div>${arrow}
        </a>
        <a id="journeyBanks" href="?deep=ford&amp;start=1340&amp;line&amp;3d&amp;pause">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M2 9q4-4 9 0t10 0t9 0M2 16q4-4 9 0t10 0t9 0M2 23q4-4 9 0t10 0t9 0"/></svg>
          <div><h2>Two banks</h2><p>Wait out the flood with a loaded worker, then follow her home.</p></div>${arrow}
        </a>
        <a id="journeyPaths" href="?deep=paths&amp;3d&amp;pause">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 29V17L6 7M16 17 26 7M6 14V7h7m6 0h7v7"/></svg>
          <div><h2>Choose a fork</h2><p>Send a scout beyond a known stand and follow her report home.</p></div>${arrow}
        </a>
        <a id="journeyStorm" href="?deep=rain&amp;start=1383&amp;3d">
          <svg class="journeySymbol" viewBox="0 0 32 32" aria-hidden="true"><path d="M23 18h2a5 5 0 1 0-1-10A8 8 0 0 0 9 10a4 4 0 0 0-1 8h2m4-2-4 8m10-8-6 12m10-7-3 6"/></svg>
          <div><h2>The flooded ford</h2><p>Ride with a scout as rising water cuts off the trail.</p></div>${arrow}
        </a>
      </div>
      <p class="journeyNote">Save a trip in Explore → Save expedition. Starting another trip leaves your checkpoint intact.</p>
    </main>`;
  document.getElementById('journeyAlbum').onclick=()=>deepAlbum();
  if(new URLSearchParams(location.search).has('archive'))deepAlbum();
  const slot='leafcutters.expedition.v1';
  const resume=document.getElementById('journeyResume'),notice=document.getElementById('journeyNotice');
  function bookmark(){
    resume.hidden=notice.hidden=true;
    let raw;
    try{raw=localStorage.getItem(slot)}
    catch{
      notice.textContent='Device saves unavailable';
      notice.hidden=false;return;
    }
    if(raw==null)return;
    try{
      // Inspect only the small envelope. Resume performs full replay checks.
      deepRequire(raw.length<=16384);
      const {check,...save}=JSON.parse(raw);
      deepRequire(save.version===1&&deepCheck(save)===check);
      deepOptions(save.seed,save.mode,save.manual);
      deepRequire(deepInt(save.time,0,deepRangeMode(save.mode)?10800:deepReplayLimit));
      deepCheckView(save.view,save.mode);
      resume.querySelector('time').textContent=clockTime(save.time);
      resume.hidden=false;
    }catch{
      notice.textContent='Could not read the saved expedition';
      notice.hidden=false;
    }
  }
  bookmark();
  addEventListener('pageshow',e=>{if(e.persisted)bookmark()});
  addEventListener('storage',e=>{if(e.key===slot||e.key===null)bookmark()});
}
