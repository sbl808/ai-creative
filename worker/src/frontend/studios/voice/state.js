// AI Creative Studio — Voice Studio / state.js (V2.1 Unified Workflow)
// Browser-side state. V2.1: mode chips (စာမျက်နှာတစ်ခုတည်း) + 4-step flow (Input/Format/Generate/Result).
// VOICE_INPUTS = Input/Format ဖောင်တန်ဖိုးများ (Step/Mode ပြောင်းလည်း မပျောက်စေရန် သီးသန့်သိမ်းသည်)
//
// Phase 8 rollout: the Universal 3-Model pilot bootstrap is appended here.
import { VOICE_MODEL_PILOT_SCRIPT } from './model-pilot.js';
import { PLAN_RECORDER_SCRIPT } from '../../models/plan-recorder.js';
import { getStudioModelStages } from '../../../config/studios.js';

const VOICE_MODEL_PILOT_ENABLED = !!(getStudioModelStages('voice') && getStudioModelStages('voice').m1.enabled);

const BASE_STATE_SCRIPT = `var TOKEN=localStorage.getItem('aics_token')||'';
var USER_PLAN='FREE';
function newVoiceState(mode,source){
  return {
    voiceMode:mode||'text-to-voice', voiceStep:1, view:'input', resultKind:null,
    voiceInput:null, voiceResult:null, audioResult:null,
    srtResult:null, translationDirection:'MY_TO_CN', translationResult:null,
    mediaOutput:'text', srtSource:null, transSource:null,
    processingState:null, errorState:null, source:source||''
  };
}
var VOICE_STATE=newVoiceState('text-to-voice','');
var VOICE_INPUTS={tts:'',speaking:'',voice:'Kore',instruction:'',audience:'လူတိုင်း',srt:''};
var VOICE_DRAFT_VALUES=null;
var LAST_AUDIO={base64:'',mime:'audio/wav',url:''};
var MEDIA_AUDIO={base64:'',mime:'',fileName:''};
var translatedSrt='';
var voiceDraftKey='aics_voice_workflow_v3';
var VOICE_REQUEST_ID=0;

`;

// Pilot bootstrap is handed to the shared shell (single injection point).
export const PILOT_BOOTSTRAP = VOICE_MODEL_PILOT_ENABLED
  ? `window.AICS_VOICE_MODEL_PILOT=true;document.addEventListener('DOMContentLoaded',function(){${VOICE_MODEL_PILOT_SCRIPT}${PLAN_RECORDER_SCRIPT}});`
  : 'window.AICS_VOICE_MODEL_PILOT=false;';

export const STATE_SCRIPT = BASE_STATE_SCRIPT;
