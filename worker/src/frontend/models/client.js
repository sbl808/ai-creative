export function modelClientScript() {
  return String.raw`function __aicsCanonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(__aicsCanonicalJson).join(',') + ']';
  var keys = Object.keys(value).sort();
  var parts = [];
  for (var i = 0; i < keys.length; i++) {
    parts.push(JSON.stringify(keys[i]) + ':' + __aicsCanonicalJson(value[keys[i]]));
  }
  return '{' + parts.join(',') + '}';
}

async function __aicsSha256Hex(value) {
  var text = typeof value === 'string' ? value : __aicsCanonicalJson(value);
  var digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  var bytes = new Uint8Array(digest);
  var hex = '';
  for (var i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, '0');
  return hex;
}

window.AICS_MODEL_CLIENT = {
  canonicalJson: __aicsCanonicalJson,
  hashPayload: __aicsSha256Hex,

  createArtifact: function (input) {
    return __aicsSha256Hex(input.payload).then(function (hash) {
      return AICS_ARTIFACTS.create({
        studioId: input.studioId,
        modelId: input.modelId,
        contentHash: hash,
        payload: input.payload,
        config: input.config,
        upstream: input.upstream,
        outputKind: input.outputKind
      });
    });
  },

  addVersion: function (artifactId, input) {
    return __aicsSha256Hex(input.payload).then(function (hash) {
      return AICS_ARTIFACTS.addVersion(artifactId, {
        contentHash: hash,
        payload: input.payload,
        config: input.config,
        upstream: input.upstream
      });
    });
  },

  approve: function (id) {
    return AICS_ARTIFACTS.approve(id).then(function (record) {
      return AICS_APPROVALS.list(record.artifactId).then(function (history) {
        return { record: record, history: history };
      });
    });
  },

  revoke: function (id, note) {
    return AICS_ARTIFACTS.revoke(id, note);
  },

  isStale: function (record, currentUpstream) {
    if (!record || !record.upstreamRef || !currentUpstream) return false;
    return record.upstreamRef.artifactId !== currentUpstream.artifactId ||
      record.upstreamRef.version !== currentUpstream.version ||
      record.upstreamRef.contentHash !== currentUpstream.contentHash;
  },

  markStaleIfNeeded: function (record, currentUpstream) {
    if (!window.AICS_MODEL_CLIENT.isStale(record, currentUpstream)) {
      return Promise.resolve({ stale: false, record: record });
    }
    return AICS_ARTIFACTS.markStale(record.id).then(function (updated) {
      return { stale: true, record: updated };
    });
  },

  cascadeStale: function (studioId, upstream) {
    if (!upstream || !upstream.artifactId) return Promise.resolve([]);
    return AICS_ARTIFACTS.list({ studioId: studioId, limit: 200 }).then(function (rows) {
      var targets = (rows || []).filter(function (record) {
        var ref = record.upstreamRef;
        if (!ref || ref.artifactId !== upstream.artifactId) return false;
        return ref.version !== upstream.version || ref.contentHash !== upstream.contentHash;
      });
      return Promise.all(targets.map(function (record) {
        return AICS_ARTIFACTS.markStale(record.id || record.artifactId);
      })).then(function () {
        return targets.map(function (record) { return record.id || record.artifactId; });
      });
    });
  },

  validateHandoff: function (input, token) {
    var body = {
      studioId: input.studioId,
      fromModel: input.fromModel,
      toModel: input.toModel,
      artifact: {
        version: input.version,
        contentHash: input.contentHash,
        payload: input.payload
      },
      upstream: input.upstream || null
    };
    return fetch('/api/models/handoff/validate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + String(token || '')
      },
      body: JSON.stringify(body)
    }).then(function (response) {
      return response.json().catch(function () { return { ok: false, error: 'invalid_response' }; });
    });
  }
};
`;
}
