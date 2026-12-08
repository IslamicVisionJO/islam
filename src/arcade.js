const OFFLINE_GAME_COVERS=null;
const Arcade = (() => {
 function cover(id){
  const src=OFFLINE_GAME_COVERS?.[id]||`arcade/covers/${id}.webp`;
  return `<span class="game-cover"><img loading="lazy" decoding="async" src="${src}" width="1920" height="1080" alt=""></span>`;
 }
 return {cover};
})();
