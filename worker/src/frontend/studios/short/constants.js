// AI Creative Studio — Short Studio / constants.js (V2 refactor)
// Browser-side constants — extracted VERBATIM from frontend/short.js (v1, byte-identical slice).
// The whole <script> is reassembled in page.js in the original source order.
//
// Phase 8 rollout: the Universal 3-Model pilot bootstrap is appended to this
// already-loading script (no page.js change). It only runs when the Short stages
// are enabled in config/studios.js.
import { SHORT_MODEL_PILOT_SCRIPT } from './model-pilot.js';
import { PLAN_RECORDER_SCRIPT } from '../../models/plan-recorder.js';
import { getStudioModelStages } from '../../../config/studios.js';

const SHORT_MODEL_PILOT_ENABLED = !!(getStudioModelStages('short') && getStudioModelStages('short').m1.enabled);

const BASE_CONSTANTS_SCRIPT = `var SHORT_TYPES=[
  {v:'1',label:'Short Video (Free)',pro:false},
  {v:'2',label:'Type 2 (Pro)',pro:true},
  {v:'3',label:'Type 3 (Pro)',pro:true},
  {v:'4',label:'Type 4 (Pro)',pro:true},
  {v:'5',label:'Type 5 (Pro)',pro:true}
];
var DURATIONS=['15 sec','30 sec','45 sec','60 sec','90 sec','120 sec'];
var SCENE_DURATIONS=['3 sec','5 sec','8 sec','10 sec','12 sec'];
var RATIOS=['9:16','16:9','1:1','4:5','21:9'];
var VIDEO_STYLES=['Cinematic','Vlog Style','TikTok Trend','Music Sync','Talking Head','Storytime','ASMR','Documentary'];
var VISUAL_STYLES=['Realistic','Cinematic Realism','Anime','3D Animation','2D Illustration','Stylized','Fantasy'];
var CAMERA_STYLES=['Dynamic','Static Shot','Handheld','Tracking Shot','Slow Motion','Drone Shot','Feature Film'];
var LANGUAGES=['မြန်မာ','English','မြန်မာ + English'];
var TONES=['Emotional','Funny','Epic','Motivational','Mysterious','Educational'];

`;

// Pilot bootstrap is handed to the shared shell (single injection point).
export const PILOT_BOOTSTRAP = SHORT_MODEL_PILOT_ENABLED
  ? `window.AICS_SHORT_MODEL_PILOT=true;document.addEventListener('DOMContentLoaded',function(){${SHORT_MODEL_PILOT_SCRIPT}${PLAN_RECORDER_SCRIPT}});`
  : 'window.AICS_SHORT_MODEL_PILOT=false;';

export const CONSTANTS_SCRIPT = BASE_CONSTANTS_SCRIPT;
