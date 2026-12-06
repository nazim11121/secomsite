<?php
// Server-side only. Never expose in browser code. Fill in a key to enable AI try-on.
return [
    'xai_api_key' => '',          // https://console.x.ai  (image editing: grok-imagine-image-2.0)
    'xai_resolution' => '1k',
    'xai_model'   => 'grok-imagine-image-2.0',
    'tryon_limit_per_session' => 8, // protects your spend
];
