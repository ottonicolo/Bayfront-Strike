const handles=`MochiWing yuen_19 66Noon Aki.exe ArcMinute sorrel WhiteKite juneau_ xiaoJit CalicoMan Niko_Lau
fish_n_rice SabaGo Katabatic KoiKoi AliceLei gochujang owen0917 pm25 lattepls tk_Lim wanderer.3
linlin EvieOnIce slowmo.77 fluxzz BentoBox sharp.turn RainCheck BubbleLum PixelTang zzzVin LeoChan8
DawnNg s4m_g TeeTee Midnight88 TaroKun hk.mist Poirot_L Twill Jin_E yoyoSeven Signal01
melo_n HK_Miles WaiLun_H AriaWing ShibaDays riko8 n0vember SobaLee snowShoe zelsa Min_ha
sleepless.p mugi88 12mm PeachRin YYK_0 TruffleSoda CapyKit MonoBlue Jade.ko lunaarc threefold
orange_x Kenji316 v_han TonicMoth Sunday.5 fishballz YukiCheng nyx111 Pilot_Ken hyacinth Sun13
oatbiscuit RoamerKL neptune8 pockyjin hailey_44 moaH HoneyLime howie.b EitoLo DustyComet Wen_R
9thFerry p1xeL Finn.Z ChalkLine koiNana neko_32 ramen.pm OtterBay Ping.w jason.M03 BaoBao
sayaka_3 RoundTrip Jae_yun 0xTEE ChaiLo winnieSK starling9 SkyKaki kktso Sakura260 cosmo.z
NoSugar_ yanH0 GreenTea88 Yama_R kkLau KeiX Eddy___ koala96 coyote.pm PanFried AidanXu
lingling_9 ryo_K tsun_10 Mira.zh PenguinBus moka230 Seaside.P Aris.Le RicePaper Josie_8 PangKit
mei031 PomeloJam chris_614 FieldNotes Hakari8 MintZip rita_w KokoSun Waffle09 Arlo.N mistyray`.split(/\s+/)

export function callSigns(seed){
  const pool=handles.slice()
  for(let i=pool.length-1;i>0;i--){
    seed=(Math.imul(seed,22695477)+1)>>>0
    const j=seed%(i+1),v=pool[i]
    pool[i]=pool[j];pool[j]=v
  }
  return ['You',...pool]
}
export function personality(game,a){
  return ((Math.imul((a.id+1)^game.startingSeed,2654435761)>>>0)%101)/100
}
