// How the game's most used skin shaders look. Their code is not public, so each one here is a new one that
// does what the names of its textures, numbers and switches say; tooling/model/looks.ts lists which
// shaders the skins use. A shader that is not here is drawn with its main texture alone.
//
// The code of a look is a GLSL function `vec4 look()` that gives a colour and how solid it is. It names the
// game's textures and numbers as the game does, a switch is a true or false, and it may use:
//   uv, onScreen     the place on the texture, and on the canvas
//   front            1 where the surface faces the camera, 0 at its edge
//   ball             the place on a "matcap", a picture of a shiny ball
//   light            the light on the surface
//   seconds          for what moves
//   edge(thickness, softness), ramp(texture, place), moving(texture, tile, speed)

export interface Look {
  /** the textures it draws with, and the switch each belongs to ("" for always) */
  textures: Record<string, string>;
  /** the textures that are white when a material has none; all others are black then */
  white?: string[];
  /** its numbers, as they are when a material does not say */
  values: Record<string, number[]>;
  /** its switches that are on when a material does not say */
  switches?: string[];
  /** when the skin's own picture says how solid it is only with this switch on, "" when it never does */
  alphaSwitch?: string;
  code: string;
}

const ONE = [1, 1, 1, 1];
const NONE = [0, 0, 0, 0];

/** patterns that run over the skin, a glowing edge, and an oily shine that changes with the view */
const iridescentScroll: Look = {
  textures: {
    Diffuse_Texture: "",
    Diffuse_Texture2: "DIFFUSE_LERP_ON",
    Color_Mask_Texture: "EXCLUDE_MASK_FROM_TINTCOLOR",
    AdditiveScrollTex: "",
    AdditiveScroll_Mask: "",
    iridescentTex: "",
    MatCap_Tex: "SPECULAR_ON",
    ScreenSpace_Texture: "USE_SCREEN_SPACE_TEXTURE",
    Pattern_Mask: "USE_SCREEN_SPACE_TEXTURE",
  },
  values: {
    TintColor: ONE,
    Exclude_Mask_from_TintColor_Value: NONE,
    Diffuse_Tex_BlendVlue: NONE,
    Diffuse_Alpha_Override: NONE,
    Diffuse_Fade_Mask_Value: [1],
    AdditiveTexTile: [1, 1],
    AdditiveTexScrollSpeed_R: NONE,
    AdditiveTexScrollSpeed_G: NONE,
    AdditiveScroll_ColorTint_R: ONE,
    AdditiveScroll_ColorTint_G: ONE,
    AdditiveStrength_R: [1],
    AdditiveStrength_G: [1],
    IridescentControl: [1, 0.5, 1],
    Iridescence_Pulse_Speed_Min: [1],
    SpecularControl: [1, 1],
    SpecularColor: ONE,
    OutlineColor: [0, 0, 0, 1],
    OutlineThickness: [0.3],
    OutlineSoftness: [0.2],
    ScreenSpace_Tiling: [1, 1],
    ScreenSpace_Texture_Tint: ONE,
    fresnelAlpha_minmax: [0, 1],
  },
  switches: ["OUTLINE_ON"],
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  if (DIFFUSE_LERP_ON) base = mix(base, texture(Diffuse_Texture2, uv), Diffuse_Tex_BlendVlue.x);
  vec4 mask = texture(AdditiveScroll_Mask, uv);
  vec3 tinted = base.rgb * TintColor.rgb;
  if (EXCLUDE_MASK_FROM_TINTCOLOR) {
    float kept = texture(Color_Mask_Texture, uv).r * Exclude_Mask_from_TintColor_Value.x;
    tinted = mix(tinted, base.rgb, clamp(kept, 0.0, 1.0));
  }
  vec3 body = tinted * light;
  if (SPECULAR_ON) {
    vec3 shine = pow(texture(MatCap_Tex, ball).rgb, vec3(max(SpecularControl.y, 0.01)));
    body += shine * SpecularColor.rgb * SpecularControl.x;
  }

  vec2 atRed = (ADDITIVESCROLLTEX_R_SCREENSPACE ? onScreen : uv) * AdditiveTexTile.xy;
  vec2 atGreen = (ADDITIVESCROLLTEX_G_SCREENSPACE ? onScreen : uv) * AdditiveTexTile.xy;
  float red = texture(AdditiveScrollTex, atRed + seconds * AdditiveTexScrollSpeed_R.xy).r;
  float green = texture(AdditiveScrollTex, atGreen + seconds * AdditiveTexScrollSpeed_G.xy).g;
  vec3 glow = red * mask.r * AdditiveStrength_R.x * AdditiveScroll_ColorTint_R.rgb
    + green * mask.g * AdditiveStrength_G.x * AdditiveScroll_ColorTint_G.rgb;

  float pulse = 1.0;
  if (IRIDESCENCE_PULSE) {
    float wave = 0.5 + 0.5 * sin(seconds * Iridescence_Pulse_Speed_Min.x);
    pulse = mix(Iridescence_Pulse_Speed_Min.y, 1.0, wave);
  }
  vec3 oily = ramp(iridescentTex, front * IridescentControl.y).rgb * IridescentControl.x * pulse;
  float rim = OUTLINE_ON ? edge(OutlineThickness.x, OutlineSoftness.x) : 0.0;
  if (OUTLINE_MASK_ON) rim *= mask.b;
  glow += IRIDESCENCE_OUTLINE ? oily * rim : oily * mask.b * tinted + OutlineColor.rgb * rim;
  if (USE_SCREEN_SPACE_TEXTURE) {
    vec4 far = texture(ScreenSpace_Texture, onScreen * ScreenSpace_Tiling.xy);
    glow += far.rgb * ScreenSpace_Texture_Tint.rgb * texture(Pattern_Mask, uv).r;
  }

  float solid = base.a * TintColor.a;
  if (OVERRIDE_DIFFUSE_ALPHA) solid = Diffuse_Alpha_Override.x;
  if (FADE_DIFFUSE_ONLY || FADE_DIFFUSE_ONLY_W_MASK) solid *= Diffuse_Fade_Mask_Value.x;
  if (USE_FRESNEL_ALPHA) solid *= smoothstep(fresnelAlpha_minmax.x, fresnelAlpha_minmax.y, 1.0 - front);
  if (SCROLL_TEXTURE_ONLY) {
    body = vec3(0.0);
    solid = strongest(glow);
  }
  if (ADDITIVE_ALPHA) solid = max(solid, strongest(glow));
  return vec4(body + glow, solid);
}`,
};

/** two patterns packed in the red and the green of one picture, with a mask in its blue, over the skin */
const packedScroll: Look = {
  textures: {
    Diffuse_Texture: "",
    Main_Texture: "MAINTEX_ON",
    OutlineMask_Texture: "OUTLINE_MASK_ON",
    MatCap_Tex: "MATCAP_ON",
    MatCap_Mask: "MATCAP_ON",
  },
  values: {
    TintColor: ONE,
    MainTex_TintColor: ONE,
    MainTex_Tile: [1, 1],
    ScrollSpeedMainTex: NONE,
    Base_Tile: [1, 1],
    Blend_Tile: [1, 1],
    ScrollSpeedBase: NONE,
    ScrollSpeedBlend: NONE,
    BaseMat_Tint: ONE,
    BlendMat_Tint: ONE,
    MaskStrength: [1],
    OutlineColor: ONE,
    OutlineControl: [0.2, 0.5],
    OutlineMask_Strength: [1],
    MatCap_Control: [1, 1],
    MatCap_TintColor: ONE,
  },
  switches: ["MASK_ON", "OUTLINE_MASK_ON"],
  code: `
vec4 look() {
  vec2 at = uv * MainTex_Tile.xy;
  if (SCROLL_MAIN_TEX) at += seconds * ScrollSpeedMainTex.xy;
  vec4 main = MAINTEX_ON ? texture(Main_Texture, at) : vec4(0.0);
  if (!USE_MAINTEXCOLOR) main.rgb *= MainTex_TintColor.rgb;
  main.a *= MainTex_TintColor.a;
  float red = moving(Diffuse_Texture, Base_Tile, ScrollSpeedBase).r;
  float green = moving(Diffuse_Texture, Blend_Tile, ScrollSpeedBlend).g;
  vec3 glow = (red * BaseMat_Tint.rgb + green * BlendMat_Tint.rgb) * TintColor.rgb;
  if (MASK_ON) glow *= texture(Diffuse_Texture, uv).b * MaskStrength.x;
  // the skin's own picture covers the patterns instead of shining through them
  if (ALPHABLEND_MAIN) glow *= 1.0 - main.a;

  if (OUTLINE_ON) {
    float rim = edge(OutlineControl.x, OutlineControl.y);
    if (OUTLINE_MASK_ON) rim *= texture(OutlineMask_Texture, uv).r * OutlineMask_Strength.x;
    else rim *= min(OutlineMask_Strength.x, 1.0);
    glow += OutlineColor.rgb * rim;
  }
  vec3 body = main.rgb * light;
  if (MATCAP_ON) {
    vec3 shine = pow(texture(MatCap_Tex, ball).rgb, vec3(max(MatCap_Control.y, 0.01)));
    body += shine * MatCap_TintColor.rgb * MatCap_Control.x * texture(MatCap_Mask, uv).r;
  }
  float solid = MAINTEX_ON ? main.a : strongest(glow);
  return vec4(body + glow, clamp(solid, 0.0, 1.0) * TintColor.a);
}`,
};

/** cloth that turns into water, mist or foam: "Mask" says where it is solid (red), see-through (green) and
 *  its tip (blue) */
const water: Look = {
  textures: {
    Diffuse_Texture: "",
    Mask: "",
    WaterShape: "",
    AdditiveScrollTex: "SURFACE_SCROLLING",
  },
  values: {
    TopArea_FresnelColor: ONE,
    TopArea_FresnelIntensity: NONE,
    TopArea_FresnelRage: [1],
    TransparentArea_FresnelColor: ONE,
    TransparentArea_ScrollingRippleColor: ONE,
    FresnelShape: [1],
    WaterShape_Tilling: [1, 1],
    WaterShape_Direction: [0, 1],
    FlowSpeed: NONE,
    Transparency_InnerTransparency: NONE,
    Transparency_WaterShape_Transparency: NONE,
    EdgeTransparency: NONE,
    MinAlpha: NONE,
    TailTipColor: ONE,
    TailTipIntensity: NONE,
    AdditiveScroll_ColorTint: ONE,
    AdditiveScroll_ColorTint_G: ONE,
    AdditiveTexTile: [1, 1],
    AdditiveTexTile_G: [1, 1],
    AdditiveTexScrollSpeed_R: NONE,
    AdditiveTexScrollSpeed_G: NONE,
    SurfaceAreaFeatureStrength: [1],
  },
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  vec4 mask = texture(Mask, uv);
  float around = 1.0 - front;
  float rim = pow(around, max(FresnelShape.x, 0.1));
  vec2 flow = WaterShape_Direction.xy * FlowSpeed.x * seconds;
  float ripple = texture(WaterShape, uv * WaterShape_Tilling.xy + flow).r;

  vec3 color = base.rgb * light;
  float topRim = pow(around, max(TopArea_FresnelRage.x, 0.1));
  color += TopArea_FresnelColor.rgb * min(TopArea_FresnelIntensity.x, 1.0) * topRim * mask.r * base.rgb;
  color += (TransparentArea_FresnelColor.rgb * rim + TransparentArea_ScrollingRippleColor.rgb * ripple) * mask.g;
  color = mix(color, TailTipColor.rgb * min(TailTipIntensity.x, 1.0), mask.b);

  float seen = Transparency_InnerTransparency.x + rim * EdgeTransparency.x;
  seen += ripple * Transparency_WaterShape_Transparency.x;
  float solid = clamp(mask.r + mask.g * seen + mask.b * around, MinAlpha.x, 1.0) * base.a;
  if (SURFACE_SCROLLING) {
    float red = moving(AdditiveScrollTex, AdditiveTexTile, AdditiveTexScrollSpeed_R).r;
    float green = moving(AdditiveScrollTex, AdditiveTexTile_G, AdditiveTexScrollSpeed_G).g;
    vec3 mist = red * AdditiveScroll_ColorTint.rgb + green * AdditiveScroll_ColorTint_G.rgb;
    mist *= texture(AdditiveScrollTex, uv).a * SurfaceAreaFeatureStrength.x;
    color += mist * max(1.0 - mask.r, 0.3);
    solid = max(solid, strongest(mist));
  }
  return vec4(color, clamp(solid, 0.0, 1.0));
}`,
};

/** fire, clouds and running patterns: the richest one, "Aspect" */
const aspect: Look = {
  textures: {
    Diffuse_Texture: "",
    Mask_Texture: "",
    Distortion_Texture: "USE_DISTORTION",
    FlowMap_Texture: "USE_FLOWMAP",
    Pattern_01: "USE_PATTERN_ONE",
    Pattern_02: "USE_PATTERN_TWO",
    FBM_Texture: "USE_FBM",
    Gradient: "USE_FBM",
    Screen_Space_Texture: "USE_SCREEN_SPACE_TEXTURE",
    Fresnel_Mask: "USE_FRESNEL",
    Fresnel_Color_Texture: "USE_FRESNEL",
    Alpha_Multiplier_Texture: "USE_ALPHA_MULTIPLIER_TEXTURE",
  },
  white: ["Alpha_Multiplier_Texture"],
  values: {
    Distortion_Tiling: [1, 1],
    Distortion_ScrollDirection: [0, 1],
    Distortion_ScrollSpeed: [0.1],
    Distortion_Strength: [0.1],
    FlowMap_Strength: NONE,
    FlowMap_Speed: NONE,
    Pattern_01_Tile: [1, 1],
    Pattern_02_Tile: [1, 1],
    Panner_ScrollDirection: [0, 1],
    Panner_ScrollDirection_02: [0, 1],
    Panner_ScrollSpeed: [0.1],
    Panner_ScrollSpeed_02: [0.1],
    Warp1_Strength: [0.1],
    Warp1_Tiling: [1, 1],
    Warp1_ScrollDirection: [1],
    Warp1_ScrollSpeed: [0.3],
    Warp2_Strength: [0.1],
    Warp2_Tiling: [1, 1],
    Warp2_ScrollDirection: [1],
    Warp2_ScrollSpeed: [0.2],
    Warp3_Strength: [0.1],
    Warp3_Tiling: [1, 1],
    Warp3_ScrollDirection: [1],
    Warp3_ScrollSpeed: [0.3],
    FBM_Alpha_Intensity: [0.5],
    FBM_Alpha_Smoothstep: [0.5, 1],
    Fresnel_As_Mask_Power: [2],
    Fresnel_As_Mask_Intensity: [1],
    Fresnel_Color: NONE,
    Fresnel_Thickness: NONE,
    Fresnel_Softness: [1],
    Fresnel_Strength: NONE,
    Fresnel_Blend_Mode: NONE,
    Screen_Space_Tiling: [2, 2],
    Screen_Space_ScrollDirection: [-2, -1],
    Screen_Space_ScrollSpeed: [0.01],
    Screen_Space_Strength: [1],
    Alpha_Multiplier: [1],
  },
  switches: [
    "USE_PANNER",
    "USE_PATTERN_ONE",
    "USE_FRESNEL_COLOR_TEXTURE",
    "USE_SCREEN_SPACE_TEXTURE",
  ],
  code: `
vec2 warp(vec2 at, vec4 tile, vec4 way, vec4 speed, vec4 strength) {
  vec4 noise = texture(FBM_Texture, at * tile.xy + seconds * way.xy * speed.x);
  return (noise.rg - 0.5) * strength.x;
}
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  vec4 mask = texture(Mask_Texture, uv);
  vec2 at = uv;
  if (USE_FLOWMAP) {
    vec2 way = (texture(FlowMap_Texture, uv).rg * 2.0 - 1.0) * FlowMap_Strength.x;
    at += way * (fract(seconds * FlowMap_Speed.x) - 0.5);
  }
  if (USE_DISTORTION) {
    vec2 run = Distortion_ScrollDirection.xy * Distortion_ScrollSpeed.x;
    vec2 bump = texture(Distortion_Texture, uv * Distortion_Tiling.xy + seconds * run).rg * 2.0 - 1.0;
    at += bump * Distortion_Strength.x;
  }

  vec3 color = base.rgb * light;
  float solid = base.a;
  float cloud = 1.0;
  if (USE_FBM) {
    vec2 first = warp(uv, Warp1_Tiling, Warp1_ScrollDirection, Warp1_ScrollSpeed, Warp1_Strength);
    vec2 second = warp(uv + first, Warp2_Tiling, Warp2_ScrollDirection, Warp2_ScrollSpeed, Warp2_Strength);
    vec2 third = warp(uv + second, Warp3_Tiling, Warp3_ScrollDirection, Warp3_ScrollSpeed, Warp3_Strength);
    vec2 blown = clamp(uv + first + second + third, 0.0, 1.0);
    vec4 fire = texture(Gradient, blown);
    cloud = texture(FBM_Texture, blown).r;
    color = mix(color, fire.rgb, mask.b * fire.a);
    if (USE_FBM_ALPHA) {
      solid *= smoothstep(FBM_Alpha_Smoothstep.x, FBM_Alpha_Smoothstep.y, cloud * FBM_Alpha_Intensity.x * 2.0);
    }
  }

  float inside = USE_INNER_FRESNEL ? front : 1.0 - front;
  float byEdge = pow(max(inside, 0.001), Fresnel_As_Mask_Power.x) * Fresnel_As_Mask_Intensity.x;
  float move = USE_PANNER ? seconds : 0.0;
  float patterns = 0.0;
  if (USE_PATTERN_ONE) {
    vec2 run = Panner_ScrollDirection.xy * Panner_ScrollSpeed.x;
    vec4 pattern = texture(Pattern_01, at * Pattern_01_Tile.xy + move * run);
    float strength = pattern.a * mask.r * (PATTERN_ONE_MASK_FRESNEL ? byEdge : 1.0);
    color = PATTERN_ONE_ADDITIVE_MASK ? color + pattern.rgb * strength : mix(color, pattern.rgb, strength);
    patterns = max(patterns, strength);
  }
  if (USE_PATTERN_TWO) {
    vec2 run = Panner_ScrollDirection_02.xy * Panner_ScrollSpeed_02.x;
    vec4 pattern = texture(Pattern_02, at * Pattern_02_Tile.xy + move * run);
    float strength = pattern.a * mask.g * (PATTERN_TWO_MASK_FRESNEL ? byEdge : 1.0);
    color = PATTERN_TWO_ADDITIVE_MASK ? color + pattern.rgb * strength : mix(color, pattern.rgb, strength);
    patterns = max(patterns, strength);
  }
  if (USE_SCREEN_SPACE_TEXTURE) {
    vec2 run = Screen_Space_ScrollDirection.xy * Screen_Space_ScrollSpeed.x;
    vec3 far = texture(Screen_Space_Texture, onScreen * Screen_Space_Tiling.xy + seconds * run).rgb;
    float strength = Screen_Space_Strength.x * mask.a;
    color = USE_SCREEN_SPACE_TEXTURE_LERP ? mix(color, far, clamp(strength, 0.0, 1.0)) : color + far * strength;
  }
  if (USE_FRESNEL) {
    vec3 tint = USE_FRESNEL_COLOR_TEXTURE ? texture(Fresnel_Color_Texture, uv).rgb : Fresnel_Color.rgb;
    float rim = edge(Fresnel_Thickness.x, Fresnel_Softness.x) * texture(Fresnel_Mask, uv).r;
    rim = clamp(rim * Fresnel_Strength.x, 0.0, 1.0);
    color = mix(color + tint * rim, mix(color, tint, rim), Fresnel_Blend_Mode.x);
  }

  if (USE_PATTERNS_ALPHA) solid = patterns;
  if (ADD_PATTERN_ALPHA) solid = max(base.a, patterns);
  if (USE_ALPHA_MULTIPLIER_TEXTURE) solid *= texture(Alpha_Multiplier_Texture, uv).r;
  return vec4(color, clamp(solid * Alpha_Multiplier.x, 0.0, 1.0));
}`,
};

/** glass and metal: the picture of a shiny ball where the mask is */
const matcapMasked: Look = {
  textures: { Diffuse_Texture: "", MatCap_Tex: "", Mask: "" },
  values: { TintColor: ONE, Intensity: [1], Alpha: [1], BlendMod: NONE },
  alphaSwitch: "USE_TEX_ALPHA",
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  vec3 shine = texture(MatCap_Tex, ball).rgb * TintColor.rgb * Intensity.x;
  // the higher the number, the more the shine keeps to where the skin itself is bright
  shine *= pow(base.rgb, vec3(max(BlendMod.x, 0.0)));
  float strength = texture(Mask, uv).r;
  vec3 color = base.rgb * light + shine * strength;
  float solid = USE_TEX_ALPHA ? base.a : 1.0;
  if (BLEND_ALPHA) solid = max(solid * (1.0 - strength), strongest(shine) * strength);
  return vec4(color, solid * Alpha.x);
}`,
};

/** a highlight where the mask is red, a coloured edge where it is green, an oily shine where it is blue */
const specularMasked: Look = {
  textures: { Diffuse_Color: "", Mask: "", iridescentTex: "IRIDESCENCE_ON" },
  values: {
    Fresnel_Color: [1, 0, 0, 1],
    Fresnel_Size: [1],
    SpecularColor: [1, 0.75, 0.11],
    MaxSpec: [64],
    IridescentControl: [1, 0.5, 1],
  },
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Color, uv);
  vec4 mask = texture(Mask, uv);
  vec3 color = base.rgb * light + SpecularColor.rgb * mask.r * highlight(MaxSpec.x);
  color += Fresnel_Color.rgb * mask.g * edge(Fresnel_Size.x * 0.5, Fresnel_Size.x * 0.5);
  if (IRIDESCENCE_ON) {
    color += ramp(iridescentTex, front * IridescentControl.y).rgb * IridescentControl.x * mask.b * base.rgb;
  }
  return vec4(color, base.a);
}`,
};

/** hair and ribbons that flow along a map of directions */
const flowing: Look = {
  textures: { Diffuse_Texture: "", FlowMap: "", Mask: "", Specular_Mask: "SPECULAR" },
  values: {
    FlowSpeed: [0.4],
    FlowIntensity: [0.15],
    Fresnel: [2],
    Fresnel_Color: [1, 0.5, 0],
    Fresnel_Color_Intensity: [1],
    SpecularColor: NONE,
    MaxSpec: [64],
  },
  switches: ["APPLY_FLOWMAP_TO_ALPHA"],
  alphaSwitch: "",
  code: `
vec4 look() {
  vec2 way = (texture(FlowMap, uv).rg * 2.0 - 1.0) * FlowIntensity.x;
  if (texture(FlowMap, uv).a < 0.5) way = vec2(0.0);
  float phase = fract(seconds * FlowSpeed.x);
  float other = fract(phase + 0.5);
  float share = abs(phase * 2.0 - 1.0);
  vec4 base = mix(texture(Diffuse_Texture, uv + way * phase), texture(Diffuse_Texture, uv + way * other), share);
  vec4 mask = mix(texture(Mask, uv + way * phase), texture(Mask, uv + way * other), share);
  if (!APPLY_FLOWMAP_TO_ALPHA) mask = texture(Mask, uv);

  vec3 color = base.rgb * light;
  // in the texture's own colours: a dark body keeps dark, and only what is bright on it glows
  color += base.rgb * Fresnel_Color.rgb * Fresnel_Color_Intensity.x * mask.g * pow(1.0 - front, max(Fresnel.x, 0.1));
  if (SPECULAR) color += SpecularColor.rgb * texture(Specular_Mask, uv).r * highlight(MaxSpec.x);
  // the texture's own alpha is empty in most of these
  return vec4(color, ALPHA ? mask.a : 1.0);
}`,
};

/** foil: a rainbow that sparkles as the surface turns */
const holographic: Look = {
  textures: {
    Diffuse_Texture: "",
    Mask_Texture: "",
    MatCap_Tex: "MATCAP_ON",
    iridescentTex: "",
    Noise_Texture: "HOLOGRAPHIC_ON",
  },
  values: {
    TintColor: ONE,
    MatCapSpecularTintColor: ONE,
    MatCapSpecularPower: [1],
    MatCap_Strength: [0.5],
    Iridescent_Value: [1],
    Iridescent_Strength: [0.5],
    BaseNoiseUVTile: [1, 1],
    BaseNoiseScrollSpeed: NONE,
    NoiseStrength: [1],
    Holo_Strength: [0.5],
    Holo_Gradient_Contrast: [1],
    Rim_Light_Power: [2],
    Rim_Light_Color: ONE,
    Rim_Light_Intensity: [2],
  },
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv) * TintColor;
  vec4 mask = texture(Mask_Texture, uv);
  vec3 color = base.rgb * light;
  if (MATCAP_ON) {
    vec3 shine = pow(texture(MatCap_Tex, ball).rgb, vec3(max(MatCapSpecularPower.x, 0.01)));
    color += shine * MatCapSpecularTintColor.rgb * MatCap_Strength.x * (MATCAP_MASK_ON ? mask.r : 1.0);
  }
  if (IRIDESCENCE_ON) {
    vec3 oily = ramp(iridescentTex, front * Iridescent_Value.x).rgb;
    color += oily * base.rgb * Iridescent_Strength.x * (IRIDESCENT_MASK_ON ? mask.g : 1.0);
  }
  if (HOLOGRAPHIC_ON) {
    float noise = moving(Noise_Texture, BaseNoiseUVTile, BaseNoiseScrollSpeed).r - 0.5;
    vec3 foil = ramp(iridescentTex, front + noise * NoiseStrength.x).rgb;
    foil = pow(foil, vec3(max(Holo_Gradient_Contrast.x, 0.01)));
    float strength = Holo_Strength.x * (HOLOGRAPHIC_MASK_ON ? mask.b : 1.0);
    color += foil * strength * (FRESNEL_MASK_HOLOGRAPHIC ? 1.0 - front : 1.0);
  }
  if (ADD_FRESNEL_RIM) {
    color += Rim_Light_Color.rgb * Rim_Light_Intensity.x * pow(1.0 - front, max(Rim_Light_Power.x, 0.1));
  }
  return vec4(color, base.a);
}`,
};

/** the gold of prestige skins: metal where the second channel of its materials is */
const prestige: Look = {
  textures: { Diffuse_Texture: "", Materials: "" },
  values: {
    SpecularColor: [1, 1, 1],
    Spec_Intensity: [1.42],
    MaxSpec: [64],
    Fresnel_Power: [1],
    Fresnel_Color: [1, 0.56, 0.96],
  },
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  float metal = texture(Materials, uv).g;
  vec3 shine = base.rgb * SpecularColor.rgb * highlight(MaxSpec.x * 0.25) * Spec_Intensity.x;
  vec3 rim = base.rgb * Fresnel_Color.rgb * pow(1.0 - front, max(Fresnel_Power.x, 0.5) + 1.0);
  return vec4(base.rgb * light + (shine + rim) * metal, base.a);
}`,
};

/** two layers that run over the skin where a mask lets them, as water and wisps */
const layered: Look = {
  textures: { Diffuse_Texture: "", Bottom_Texture: "", Top_Texture: "", Alpha_Mask: "" },
  white: ["Alpha_Mask"],
  values: {
    Diffuse_Tint: [1, 1, 1],
    Diffuse_AlphaIntensity: [1],
    Bottom_AlphaIntensity: [1],
    Top_AlphaIntensity: [1],
    Bottom_UVScale: [1, 1],
    Top_UVScale: [1, 1],
    Bottom_ScrollSpeed: [1, 1],
    Top_ScrollSpeed: [1, 1],
    Alpha_Bounds: [0.3, 0.4],
    Alpha_Bias: NONE,
  },
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  vec4 bottom = moving(Bottom_Texture, Bottom_UVScale, Bottom_ScrollSpeed);
  vec4 top = moving(Top_Texture, Top_UVScale, Top_ScrollSpeed);
  vec4 mask = texture(Alpha_Mask, uv);
  float open = DIFFUSEHOLD_USING_BCHANNEL ? 1.0 - mask.b : 1.0;
  float low = clamp(bottom.a * Bottom_AlphaIntensity.x, 0.0, 1.0) * open;
  float high = clamp(top.a * Top_AlphaIntensity.x, 0.0, 1.0) * open;
  vec3 color = base.rgb * Diffuse_Tint.rgb * light;
  color = mix(mix(color, bottom.rgb, low * (1.0 - base.a * 0.5)), top.rgb, high * (1.0 - base.a * 0.5));

  float solid = ONLY_PATTERN_ALPHA ? 0.0 : base.a * Diffuse_AlphaIntensity.x;
  solid = clamp(solid + max(low, high) * mask.g, 0.0, 1.0);
  float limit = max(Alpha_Bounds.y, Alpha_Bounds.x + 0.001);
  return vec4(color, solid * smoothstep(Alpha_Bounds.x, limit, mask.r + Alpha_Bias.x));
}`,
};

/** the skin, with a shiny ball and an oily shine where masks let them, and an edge */
const matcapOutline: Look = {
  textures: {
    Diffuse_Texture: "",
    MatCap_Tex: "MATCAP_ON",
    OutlineMask_Texture: "",
    iridescentTex: "IRIDESCENCE_ON",
  },
  values: {
    TintColor: ONE,
    MatCap_Strength: [1],
    SpecularTintColor: ONE,
    SpecularPower: [2],
    IridescentControl: [1, 0.5, 1],
    OutlineColor: ONE,
    OutlineController: [0.05, 0.5],
    OutlineMask_Strength: [1],
  },
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv) * TintColor;
  vec4 mask = texture(OutlineMask_Texture, uv);
  vec3 color = base.rgb * light;
  if (MATCAP_ON) {
    vec3 shine = pow(texture(MatCap_Tex, ball).rgb, vec3(max(SpecularPower.x, 0.01)));
    color += shine * SpecularTintColor.rgb * MatCap_Strength.x * (MATCAP_MASK_ON ? mask.g : 1.0);
  }
  if (IRIDESCENCE_ON) {
    color += ramp(iridescentTex, front * IridescentControl.y).rgb * IridescentControl.x * mask.b;
  }
  if (OUTLINE_ON) {
    float rim = edge(OutlineController.x, OutlineController.y);
    color += OutlineColor.rgb * rim * (OUTLINE_MASK_ON ? mask.r * OutlineMask_Strength.x : 1.0);
  }
  return vec4(color, base.a);
}`,
};

/** a sky of stars in the skin's dark spots */
const stars: Look = {
  textures: { Diffuse_Texture: "", SS_Texture: "", Mask1: "", Mask2: "" },
  values: {
    Color: [0.81, 0.05, 0.91, 1],
    SS_Scale: [1],
    SS_rate: NONE,
    Fresnel_Size: [1],
    Blue_Scale: [1, 1],
    Blue_Rate: NONE,
  },
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  vec4 mask = texture(Mask2, uv);
  vec2 at = (USE_LOCAL_SPACE ? uv : onScreen) * SS_Scale.x + seconds * SS_rate.xy;
  float cloud = moving(Mask1, Blue_Scale, Blue_Rate).b;
  vec3 color = base.rgb * light + texture(SS_Texture, at).rgb * Color.rgb * mask.r * (0.5 + cloud);
  color += Color.rgb * mask.g * edge(Fresnel_Size.x * 0.3, Fresnel_Size.x * 0.5) * 0.6;
  return vec4(color, base.a);
}`,
};

/** the skin and nothing else, solid or not */
const plainAlpha: Look = {
  textures: { Diffuse_Texture: "" },
  values: { Alpha: [1] },
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  return vec4(base.rgb * light, base.a * Alpha.x);
}`,
};

const diffuseBloom: Look = {
  textures: { Diffuse_Texture: "", Mask_Texture_red: "" },
  values: { Bloom_Color: NONE, Bloom_Intensity: [1] },
  alphaSwitch: "USE_ALPHA",
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  vec3 tint = BLOOM_USE_DIFFUSE_COLOR ? base.rgb : Bloom_Color.rgb;
  float strength = texture(Mask_Texture_red, uv).r * min(Bloom_Intensity.x, 1.0) * 0.4;
  return vec4(base.rgb * light + tint * strength, USE_ALPHA ? base.a : 1.0);
}`,
};

/** one glow that runs over the skin */
const simpleScroll: Look = {
  textures: { Diffuse_Texture: "", Mask_Texture: "" },
  values: {
    Additive_Intensity: [1],
    Addative_Color: [1, 1, 1],
    Noise_Scale: [1, 1],
    Scroll_Speed: NONE,
  },
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  float noise = moving(Mask_Texture, Noise_Scale, Scroll_Speed).g * texture(Mask_Texture, uv).r;
  return vec4(base.rgb * light + Addative_Color.rgb * Additive_Intensity.x * noise, base.a);
}`,
};

/** flames cut out of a gradient by a mask that runs */
const maskedFlames: Look = {
  textures: { Diffuse_Texture: "", Panning_Texture: "" },
  values: { Panning_Scale: [1, 1], Panning_Speed: [1], Alpha_Control: NONE },
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  float shape = moving(Panning_Texture, Panning_Scale, Panning_Speed).r;
  return vec4(base.rgb, base.a * clamp(shape + Alpha_Control.x, 0.0, 1.0));
}`,
};

/** smoke and cloth that waver, thinner towards their ends */
const wavering: Look = {
  textures: {
    Diffuse_Texture: "",
    MaskTexture: "",
    PatternTexture: "",
    SecondaryDiffuseTexture: "USE_SECONDARY_DIFFUSE",
    DiffuseTintTexture: "USE_TINT_TEXTURE",
  },
  white: ["DiffuseTintTexture"],
  values: {
    DiffuseScroll: NONE,
    DiffuseTiling: [1, 1],
    SeondaryDiffuseScroll: NONE,
    SecondaryDiffuseTiling: [1, 1],
    DistortIntensity: [1],
    DistortSpeed: NONE,
    DistortTilling: [1, 1],
    TintColor: ONE,
    OutlineColor: ONE,
    OutlineWidth: [0],
  },
  code: `
vec4 look() {
  float loose = texture(MaskTexture, uv).g;
  vec2 bump = moving(PatternTexture, DistortTilling, DistortSpeed).rg - 0.5;
  vec2 at = bump * DistortIntensity.x * loose * 0.12;
  if (USE_FRESNEL_FOR_DISTORTION_INTENSITY) at *= 1.5 - front;
  vec4 base = texture(Diffuse_Texture, uv * DiffuseTiling.xy + seconds * DiffuseScroll.xy + at);
  if (USE_SECONDARY_DIFFUSE) {
    vec4 other = texture(SecondaryDiffuseTexture, uv * SecondaryDiffuseTiling.xy + seconds * SeondaryDiffuseScroll.xy + at);
    base.rgb = mix(base.rgb, other.rgb, other.a);
  }
  if (USE_TINT_TEXTURE) base.rgb *= texture(DiffuseTintTexture, uv).rgb;
  if (USE_TINTCOLOR) base *= TintColor;
  if (USE_OUTLINE) base.rgb += OutlineColor.rgb * edge(clamp(OutlineWidth.x, 0.0, 1.0) * 0.5, 0.3);
  float solid = USE_DIFFUSE_TEX_ALPHA ? base.a : 1.0;
  if (USE_FRESNEL_FOR_ALPHA) solid *= smoothstep(0.0, 0.6, front);
  return vec4(base.rgb * light, solid);
}`,
};

/** a screen of large round pixels that plays the frames of a picture */
const pixels: Look = {
  textures: { Flipbook: "", Mask: "" },
  white: ["Mask"],
  values: {
    UV_Tile: [1, 1],
    UV_Offset: NONE,
    Pixel_Number: [11],
    Aspect_Ratio: [2.2],
    Flipbook_Size: [1, 1],
    Flipbook_Speed: [60],
    Frame_Index: NONE,
    Frame_Radius: [1],
    Frame_Color: [0, 0, 0, 1],
  },
  switches: ["USE_PIXELATE", "USE_TRANSPARENT_FRAME"],
  code: `
vec4 look() {
  vec2 at = (USE_MATCAP_UV ? ball : uv) * UV_Tile.xy + UV_Offset.xy;
  vec2 count = max(vec2(Pixel_Number.x * max(Aspect_Ratio.x, 0.01), Pixel_Number.x), 1.0);
  vec2 inCell = fract(at * count) - 0.5;
  if (USE_PIXELATE) at = (floor(at * count) + 0.5) / count;
  float number = floor(Frame_Index.x + seconds * Flipbook_Speed.x);
  vec4 shown = frameOf(Flipbook, fract(at), Flipbook_Size.xy, number);

  float solid = USE_R_CHANNEL_AS_ALPHA ? shown.r : shown.a;
  if (USE_PIXELATE) {
    float dot = smoothstep(0.5, 0.42, length(inCell) / max(Frame_Radius.x, 0.01));
    shown.rgb = mix(Frame_Color.rgb, shown.rgb, dot);
    if (USE_TRANSPARENT_FRAME) solid *= dot;
  }
  return vec4(shown.rgb, solid * texture(Mask, uv).r);
}`,
};

/** eyes and faces that are frames of one picture */
const flipbook: Look = {
  textures: { Diffuse_Texture: "", FlipbookBlend_Tex: "" },
  values: {
    TintColor: ONE,
    BlendTexUV_Tile: [1, 1],
    FlipbookSize: [2, 2],
    FrameIndex: NONE,
    FlipbookSpeed: [1],
    BlendValue: [0.5],
    OutlineColor: [0, 0, 0, 1],
    OutlineThickness: [0.3],
    OutlineSoftness: NONE,
  },
  code: `
vec4 look() {
  float number = floor(FrameIndex.x + (ANIMATION_ON ? seconds * FlipbookSpeed.x : 0.0));
  vec4 shown = frameOf(FlipbookBlend_Tex, uv * BlendTexUV_Tile.xy, FlipbookSize.xy, number);
  vec4 base = mix(texture(Diffuse_Texture, uv), shown, BlendValue.x * shown.a) * TintColor;
  vec3 color = base.rgb * light + OutlineColor.rgb * edge(OutlineThickness.x, OutlineSoftness.x);
  return vec4(color, base.a);
}`,
};

const flipbookFrame: Look = {
  textures: { FlipbookBlend_Tex: "" },
  values: {
    TintColor: ONE,
    BlendTexUV_Tile: [1, 1],
    FlipbookSize: [2, 2],
    FrameIndex: NONE,
    FlipbookAnimSpeed: NONE,
    FinalAlpha: [1],
  },
  code: `
vec4 look() {
  float number = floor(FrameIndex.x + (FLIPBOOK_ANIMATION_ON ? seconds * FlipbookAnimSpeed.x : 0.0));
  vec4 shown = frameOf(FlipbookBlend_Tex, uv * BlendTexUV_Tile.xy, FlipbookSize.xy, number);
  if (TINTCOLOR_ON) shown *= TintColor;
  return vec4(shown.rgb * light, shown.a * FinalAlpha.x);
}`,
};

/** the skin with what glows in the red and the green of a running picture, wavering by its blue */
const emission: Look = {
  textures: {
    Diffuse_Texture: "",
    EmissionR_DistortionG_Texture: "",
    Scroll_Texture: "",
  },
  values: {
    TintColor: ONE,
    EmissionColor: [0, 0, 0, 1],
    DistortionStrength: NONE,
    Outline_Color: [0, 0, 0, 1],
    Outline_Control: [0.45, 0.01],
    OutlineBlendValue: NONE,
    VFX_ScrollTex_R_Tint: [0, 0, 0, 1],
    VFX_ScrollTex_R_UV_Tile: [1, 1],
    VFX_ScrollTex_R_UV_Scroll_Speed: NONE,
    VFX_ScrollTex_G_Tint: [0, 0, 1, 1],
    VFX_ScrollTex_G_UV_Tile: [1, 1],
    VFX_ScrollTex_G_UV_Scroll_Speed: NONE,
    VFX_ScrollTex_B_UV_Tile: [1, 1],
    VFX_ScrollTex_B_UV_Scroll_Speed: NONE,
    VFX_MaskStrength: [1],
    FresnelOutlineOnly_Color: ONE,
    FresnelOutlineOnly_BaseColor: [0, 0, 0, 1],
    FresnelOutlineOnly_Control: [0.1, 1],
  },
  switches: ["OUTLINE_ON"],
  code: `
vec4 look() {
  vec4 packed = texture(EmissionR_DistortionG_Texture, uv);
  // blue is where the patterns run on an ordinary part; one that is an effect as a whole has them all over
  float area = ALL_ADDITIVE_ON ? clamp(packed.b * VFX_MaskStrength.x, 0.0, 1.0) : 1.0;
  vec2 at = vec2(0.0);
  if (DISTORTION_ON) {
    float bump = moving(EmissionR_DistortionG_Texture, vec4(1.0), VFX_ScrollTex_G_UV_Scroll_Speed).g - 0.5;
    at = vec2(bump * DistortionStrength.x * area);
  }
  vec4 base = texture(Diffuse_Texture, uv + at) * TintColor;
  vec3 color = base.rgb * light + EmissionColor.rgb * packed.r;
  float solid = base.a;
  float red = moving(Scroll_Texture, VFX_ScrollTex_R_UV_Tile, VFX_ScrollTex_R_UV_Scroll_Speed).r;
  float green = moving(Scroll_Texture, VFX_ScrollTex_G_UV_Tile, VFX_ScrollTex_G_UV_Scroll_Speed).g;
  float whole = moving(Scroll_Texture, VFX_ScrollTex_B_UV_Tile, VFX_ScrollTex_B_UV_Scroll_Speed).b;
  if (VFX_SCROLLTEX_R_ADDITIVE_ON) color += area * red * max(VFX_ScrollTex_R_Tint.rgb, 0.0);
  if (VFX_SCROLLTEX_G_ADDITIVE_ON) color += area * green * max(VFX_ScrollTex_G_Tint.rgb, 0.0);
  if (OUTLINE_ON) {
    float rim = edge(Outline_Control.x, Outline_Control.y);
    color = mix(color, Outline_Color.rgb, rim * OutlineBlendValue.x);
  }
  if (FRESNEL_OUTLINE_ONLY) {
    float rim = edge(FresnelOutlineOnly_Control.x, FresnelOutlineOnly_Control.y);
    color = mix(FresnelOutlineOnly_BaseColor.rgb, FresnelOutlineOnly_Color.rgb, rim);
    // glass: clear in the middle, seen at its edge
    solid *= mix(FresnelOutlineOnly_BaseColor.a, FresnelOutlineOnly_Color.a, rim);
  }
  return vec4(color, VFX_ALPHA_ON ? solid * whole : solid);
}`,
};

/** a second mesh round the first that shows only behind it, as an outline */
const outlineHull: Look = {
  textures: { Diffuse_Texture: "USE_GRADIENT_COLOR" },
  values: { Outline_Color: NONE },
  alphaSwitch: "USE_ALPHA_CHANNEL",
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  vec3 color = USE_GRADIENT_COLOR ? base.rgb : Outline_Color.rgb;
  return vec4(color, USE_ALPHA_CHANNEL ? base.a : 1.0);
}`,
};

/** a coloured edge where the mask is red */
const colouredEdge: Look = {
  textures: { Diffuse_Color: "", Mask: "" },
  values: { Fresnel_Color: [1, 0, 0, 1], Fresnel_Size: [1] },
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Color, uv);
  float rim = edge(Fresnel_Size.x * 0.3, Fresnel_Size.x * 0.5) * texture(Mask, uv).r;
  return vec4(base.rgb * light + Fresnel_Color.rgb * rim, base.a);
}`,
};

/** a weapon that changes into another: its first picture, with a lit edge */
const twoStates: Look = {
  textures: { Main_Texture: "", Secondary_Texture: "", Mask: "" },
  values: {
    Transition_Value: NONE,
    Fresnel_Color: [1, 0, 0, 1],
    Fresnel_Size: [2],
    Fresnel_Power: [3],
    Emissive_Value: [1],
  },
  code: `
vec4 look() {
  vec4 base = mix(texture(Main_Texture, uv), texture(Secondary_Texture, uv), clamp(Transition_Value.x, 0.0, 1.0));
  vec4 mask = texture(Mask, uv);
  vec3 color = base.rgb * light * (1.0 + min(Emissive_Value.x * 0.1, 1.0) * mask.r);
  color += Fresnel_Color.rgb * mask.g * Fresnel_Size.x * pow(1.0 - front, max(Fresnel_Power.x, 0.1));
  return vec4(color, base.a);
}`,
};

/** plastic and jelly, or clear glass when the skin's own picture is left out: a shiny ball's picture whose
 *  middle grey changes nothing, and on glass the denser towards the edge */
const jelly: Look = {
  textures: { Diffuse_Texture: "BLEND_DIFFUSE", MatCap_03: "", Mask: "" },
  white: ["Diffuse_Texture", "Mask"],
  values: { Trans_Color: ONE, Alpha_Control: NONE },
  switches: ["BLEND_DIFFUSE"],
  alphaSwitch: "USE_DIFFUSE_ALPHA",
  code: `
vec4 look() {
  vec3 shine = texture(MatCap_03, ball).rgb;
  if (BLEND_DIFFUSE) {
    vec4 base = texture(Diffuse_Texture, uv);
    return vec4(base.rgb * light * shine * 2.0, USE_DIFFUSE_ALPHA ? base.a : 1.0);
  }
  float solid = Alpha_Control.x + strongest(shine) * 0.35 + edge(0.1, 0.6) * 0.5;
  return vec4(shine * Trans_Color.rgb, clamp(solid, 0.0, 0.95) * texture(Mask, uv).r);
}`,
};

/** something to look through with a shine on it: the shine stays when the rest is nearly clear */
const clearShine: Look = {
  textures: { Diffuse_Texture: "", MatCap_Tex: "", Mask_Texture: "MASK_MATCAP" },
  white: ["Mask_Texture"],
  values: { Alpha: [1], BlendMod: NONE },
  alphaSwitch: "USE_TEX_ALPHA",
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  vec3 shine = texture(MatCap_Tex, ball).rgb * BlendMod.x;
  if (MASK_MATCAP) shine *= texture(Mask_Texture, uv).r;
  float solid = (USE_TEX_ALPHA ? base.a : 1.0) * Alpha.x;
  if (BLEND_ALPHA) solid = max(solid, strongest(shine));
  return vec4(base.rgb * light + shine, solid);
}`,
};

/** a body with flames or a spirit on it, whose edges are soft. How solid a part is, its picture says or the
 *  mask's green. The mask's red is where the edges are soft, and its alpha a pattern that runs over it */
const spirit: Look = {
  textures: { Diffuse_Texture: "", Mask_Texture: "", Additive_Mask_Texture: "USE_ADDITIVE_PANNER" },
  white: ["Mask_Texture"],
  values: {
    AlphaFresnel_Size: [1],
    AlphaFresnel_Bias: [1],
    X_Scale: [1],
    Y_Scale: [1],
    X_Speed: NONE,
    Y_Speed: NONE,
    Color1: ONE,
  },
  alphaSwitch: "",
  code: `
vec4 look() {
  vec4 base = texture(Diffuse_Texture, uv);
  vec4 mask = texture(Mask_Texture, uv);
  vec3 color = base.rgb * light;
  if (USE_ADDITIVE_PANNER) {
    vec2 at = uv * vec2(X_Scale.x, Y_Scale.x) + seconds * vec2(X_Speed.x, Y_Speed.x);
    color += Color1.rgb * texture(Mask_Texture, at).a * texture(Additive_Mask_Texture, uv).r;
  }
  float soft = clamp(pow(max(front, 0.001), AlphaFresnel_Size.x) * AlphaFresnel_Bias.x, 0.0, 1.0);
  return vec4(color, max(base.a, mask.g) * mix(1.0, soft, mask.r));
}`,
};

/** shaders without a look here that keep something else in the alpha of their texture, such as where a
 *  pattern shows: their parts are solid whatever it says */
export const SOLID_SHADERS = new Set([
  "Ahri_Popstar_Crystal_Twinkly",
  "AnodizedMetal",
  "Dissolve_Diffuse_Maps_Iridescence",
  "HKG_Malphite_Arm",
  "Kayle_Body",
  "Kayle_Wings_Skins",
  "LLM_BASE",
  "Rakan_Skin03_Cloak",
  "ScreenSpacePan_Masked_ColourFresnel",
  "ScrollingUVs_Evelynn",
  "ScrollingUVs_Masked_ColorDodge",
  "ScrollingUVs_MultiLayer",
  "Shen_Skin16_Flamebody",
  "TailMaterialShiny",
]);

/** by the name of the game's shader */
export const LOOKS: Record<string, Look> = {
  AlphaBlend_Additive_Scroll_Packed: packedScroll,
  Aspect: aspect,
  Darkstar: stars,
  Diffuse_Alpha: plainAlpha,
  Diffuse_Bloom: diffuseBloom,
  Distortion_Diffuse_Alpha: wavering,
  Flipbook_Frame_Select: flipbookFrame,
  Flipbook_Outline_blend: flipbook,
  Fresnel_Basic: colouredEdge,
  Fresnel_Bloom_Basic: colouredEdge,
  Harrowing_Base: spirit,
  HKG_Diff_Flowmap_Bloom: flowing,
  HKG_MatCap_Diff_Alpha: clearShine,
  HKG_MatCap_Diff_Mask_Alpha: matcapMasked,
  HKG_MatCap_LuLu_Skin26: jelly,
  HKG_Outline: outlineHull,
  LLM_Prestige_Gold: prestige,
  Matcap_Iridescent_Holographic: holographic,
  MechaKingdom_Jax: twoStates,
  Outline_Iridescent_Add_Scroll: iridescentScroll,
  Outline_MatCap_RMA_VertexDeform: matcapOutline,
  PBR_ToonShading: emission,
  PBR_VFX: emission,
  PixelMatrix: pixels,
  ScrollingMaskedDiffuseBloom: maskedFlames,
  ScrollingUVs_MultiLayer_Alpha_Bloom_Wobble: layered,
  ScrollingUVs_Simple: simpleScroll,
  Specular_Fresnel_Masked: specularMasked,
  Onsen: water,
};
