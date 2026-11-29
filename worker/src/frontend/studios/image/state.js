// AI Creative Studio — Image Studio / state.js (V2 refactor)
// Browser-side state — extracted VERBATIM from frontend/image.js (v1, byte-identical slice).
// The whole <script> is reassembled in page.js in the original source order.
//
// Phase 8 rollout: the Universal 3-Model pilot bootstrap is appended here
// (no page.js change). It only runs when Image stages are enabled.
import { IMAGE_MODEL_PILOT_SCRIPT } from './model-pilot.js';
import { PLAN_RECORDER_SCRIPT } from '../../models/plan-recorder.js';
import { getStudioModelStages } from '../../../config/studios.js';

const IMAGE_MODEL_PILOT_ENABLED = !!(getStudioModelStages('image') && getStudioModelStages('image').m1.enabled);

const BASE_STATE_SCRIPT = `
var token=localStorage.getItem('aics_token')||'';
var userEmail=localStorage.getItem('aics_email')||'';
var userPlan=localStorage.getItem('aics_plan')||'FREE';
var isPro=(userPlan==='PRO');

var MAX_REF=5;
var selectedImageType='1';
var refImages=[];
var originalIdea='';
var latestPrompt='';
var prepPrompt='';
var finalPromptManual=false;
var prepareBusy=false;
var generateBusy=false;
var regenBusy=false;
var statusTimers={};

// ===== IMAGE MAP State (Instruction Section 11) =====
var imageMap={
  subject:{description:'',referenceImage:null},
  style:{description:''},
  environment:{description:'',referenceImage:null},
  lighting:{description:''},
  camera:{description:''},
  finalPrompt:'',
  finalImage:null
};

`;

// Pilot bootstrap is handed to the shared shell (single injection point).
export const PILOT_BOOTSTRAP = IMAGE_MODEL_PILOT_ENABLED
  ? `window.AICS_IMAGE_MODEL_PILOT=true;document.addEventListener('DOMContentLoaded',function(){${IMAGE_MODEL_PILOT_SCRIPT}${PLAN_RECORDER_SCRIPT}});`
  : 'window.AICS_IMAGE_MODEL_PILOT=false;';

export const STATE_SCRIPT = BASE_STATE_SCRIPT;
