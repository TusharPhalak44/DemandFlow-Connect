import {
  APPEARANCE_STORAGE_KEY,
  LEGACY_THEME_STORAGE_KEY,
  PALETTE_PRESETS,
  derivePaletteTokens,
  type PalettePresetId,
} from "./appearance-palette";

/**
 * Generates a compact, zero-flash inline script for <head> that reads cached
 * appearance settings from localStorage (and optional URL overrides) and applies
 * theme class + accent/campaign CSS variables synchronously before first paint.
 */
export function buildAppearanceInitScript(): string {
  const precomputed: Record<
    PalettePresetId,
    {
      light: ReturnType<typeof derivePaletteTokens>;
      dark: ReturnType<typeof derivePaletteTokens>;
    }
  > = {} as Record<
    PalettePresetId,
    {
      light: ReturnType<typeof derivePaletteTokens>;
      dark: ReturnType<typeof derivePaletteTokens>;
    }
  >;

  for (const preset of PALETTE_PRESETS) {
    precomputed[preset.id] = {
      light: derivePaletteTokens(preset.id, null, "light"),
      dark: derivePaletteTokens(preset.id, null, "dark"),
    };
  }

  return `(function(){try{
var PRESETS=${JSON.stringify(precomputed)};
var params=new URLSearchParams(window.location.search);
var urlTheme=params.get('theme');
var urlPalette=params.get('palette');
var raw=window.localStorage.getItem('${APPEARANCE_STORAGE_KEY}');
var saved=null;
if(raw){try{saved=JSON.parse(raw);}catch(e){}}
var legacy=window.localStorage.getItem('${LEGACY_THEME_STORAGE_KEY}');
var mode=(urlTheme==='light'||urlTheme==='dark')?urlTheme:(saved&&(saved.mode==='light'||saved.mode==='dark'||saved.mode==='system')?saved.mode:(legacy==='dark'?'dark':'light'));
var sysDark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;
var resolved=mode==='system'?(sysDark?'dark':'light'):mode;
var root=document.documentElement;
root.classList.remove('dark','light');
root.classList.add(resolved);
root.dataset.theme=resolved;
var palette=(urlPalette&&PRESETS[urlPalette])?urlPalette:(saved&&saved.palette?saved.palette:'teal-slate');
root.dataset.palette=palette;
var tok=PRESETS[palette]?PRESETS[palette][resolved]:null;
if(!tok&&saved&&saved.derived&&saved.derived[resolved]){tok=saved.derived[resolved];}
if(tok){
var s=root.style;
s.setProperty('--accent',tok.accent);
s.setProperty('--accent-hover',tok.accentHover);
s.setProperty('--accent-active',tok.accentActive);
s.setProperty('--accent-foreground',tok.accentForeground);
s.setProperty('--accent-soft',tok.accentSoft);
s.setProperty('--accent-border',tok.accentBorder);
s.setProperty('--accent-glow',tok.accentGlow);
s.setProperty('--neu-cta',tok.ctaShadow);
if(tok.campaigns){for(var i=0;i<tok.campaigns.length;i++){var id=i+1;s.setProperty('--campaign-'+id,tok.campaigns[i].solid);s.setProperty('--campaign-'+id+'-soft',tok.campaigns[i].soft);s.setProperty('--campaign-'+id+'-text',tok.campaigns[i].text);}}
}
}catch(e){}})();`;
}
