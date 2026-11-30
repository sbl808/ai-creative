import {
  STUDIO_HANDOFF_CONTRACT_VERSION,
  STUDIO_REGISTRY,
  STUDIO_HANDOFF_TARGETS,
} from '../../../core/contracts/studio-handoff.js';

const HANDOFF_SOURCE_IDS = JSON.stringify(STUDIO_REGISTRY.map((studio) => studio.id));
const HANDOFF_TARGET_IDS = JSON.stringify(STUDIO_HANDOFF_TARGETS.map((studio) => studio.id));

const SCRIPT = String.raw`var __aicsHandoffSources = ${HANDOFF_SOURCE_IDS};
var __aicsHandoffTargets = ${HANDOFF_TARGET_IDS};
var __aicsHandoffVersion = ${STUDIO_HANDOFF_CONTRACT_VERSION};

function __aicsHandoffId(){return 'h_'+Date.now().toString(36)+Math.random().toString(36).slice(2,11);}
function __aicsHandoffPlainObject(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 var prototype=Object.getPrototypeOf(value);
 return prototype===Object.prototype||prototype===null;
}
function __aicsValidateHandoff(input){
 if(!__aicsHandoffPlainObject(input))throw __aicsStorageError('invalid_handoff');
 if(input.contractVersion!==__aicsHandoffVersion)throw __aicsStorageError('unsupported_handoff_version');
 if(typeof input.source!=='string'||__aicsHandoffSources.indexOf(input.source)===-1)throw __aicsStorageError('invalid_handoff_source');
 if(typeof input.target!=='string'||__aicsHandoffTargets.indexOf(input.target)===-1)throw __aicsStorageError('invalid_handoff_target');
 if(!__aicsHandoffPlainObject(input.payload))throw __aicsStorageError('invalid_handoff_payload');
 if(input.createdAt!==undefined&&(typeof input.createdAt!=='string'||Number.isNaN(Date.parse(input.createdAt))))throw __aicsStorageError('invalid_handoff_timestamp');
 if(input.sourceRecordId!==undefined&&(typeof input.sourceRecordId!=='string'||input.sourceRecordId.length>200))throw __aicsStorageError('invalid_handoff_source_record_id');
}
function __aicsBuildHandoff(input){
 input=input||{};
 var handoff={
  contractVersion:input.contractVersion===undefined?__aicsHandoffVersion:input.contractVersion,
  source:input.source,
  target:input.target,
  payload:input.payload,
  createdAt:input.createdAt||new Date().toISOString()
 };
 if(input.sourceRecordId)handoff.sourceRecordId=input.sourceRecordId;
 __aicsValidateHandoff(handoff);
 return handoff;
}
window.AICS_HANDOFFS={
 build:function(input){return __aicsBuildHandoff(input);},
 create:function(input){var ownerId,envelope;try{ownerId=__aicsRequireUserId();envelope=__aicsBuildHandoff(input);}catch(error){return Promise.reject(error);}
  var record=Object.assign({id:__aicsHandoffId(),ownerId:ownerId},envelope);
  return __aicsDbOpen().then(function(db){return new Promise(function(resolve,reject){var tx;try{tx=db.transaction('studio_handoffs','readwrite');}catch(error){reject(__aicsStorageError('indexeddb_transaction_failed',error));return;}
   tx.oncomplete=function(){resolve({id:record.id,createdAt:record.createdAt});};tx.onerror=function(){reject(__aicsStorageError('indexeddb_transaction_failed',tx.error));};tx.onabort=function(){reject(__aicsStorageError('indexeddb_transaction_aborted',tx.error));};
   try{tx.objectStore('studio_handoffs').add(record);}catch(error){try{tx.abort();}catch(e){}reject(__aicsStorageError('indexeddb_write_failed',error));}
  });});
 },
 get:function(id){var ownerId=__aicsUserId();id=String(id||'');if(!ownerId||!id||id.length>100)return Promise.resolve(null);
  return __aicsDbOpen().then(function(db){return new Promise(function(resolve,reject){var tx;try{tx=db.transaction('studio_handoffs','readonly');}catch(error){reject(__aicsStorageError('indexeddb_transaction_failed',error));return;}
   var result=null,req=tx.objectStore('studio_handoffs').get(id);req.onsuccess=function(){var r=req.result;if(r&&String(r.ownerId||'')===String(ownerId)){try{__aicsValidateHandoff(r);result=r;}catch(error){result=null;}}};req.onerror=function(){reject(__aicsStorageError('indexeddb_read_failed',req.error));};
   tx.oncomplete=function(){resolve(result);};tx.onerror=function(){reject(__aicsStorageError('indexeddb_transaction_failed',tx.error));};tx.onabort=function(){reject(__aicsStorageError('indexeddb_transaction_aborted',tx.error));};
  });});
 },
 remove:function(id){var ownerId;try{ownerId=__aicsRequireUserId();}catch(error){return Promise.reject(error);}id=String(id||'');if(!id||id.length>100)return Promise.reject(__aicsStorageError('invalid_handoff_id'));
  return __aicsDbOpen().then(function(db){return new Promise(function(resolve,reject){var tx;try{tx=db.transaction('studio_handoffs','readwrite');}catch(error){reject(__aicsStorageError('indexeddb_transaction_failed',error));return;}
   var store=tx.objectStore('studio_handoffs'),req=store.get(id);req.onsuccess=function(){var r=req.result;if(r&&String(r.ownerId||'')===ownerId)store.delete(id);};req.onerror=function(){reject(__aicsStorageError('indexeddb_read_failed',req.error));};
   tx.oncomplete=function(){resolve(true);};tx.onerror=function(){reject(__aicsStorageError('indexeddb_transaction_failed',tx.error));};tx.onabort=function(){reject(__aicsStorageError('indexeddb_transaction_aborted',tx.error));};
  });});
 }
};`;

export function handoffsRepositoryScript(){return SCRIPT;}
