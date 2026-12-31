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
mei031 PomeloJam chris_614 FieldNotes Hakari8 MintZip rita_w KokoSun Waffle09 Arlo.N mistyray
Atoll_28 dandelion5 Luke.L softloc Bonbon_17 SkyBlue_8 MisoPixel tiny_sat lily_w ByteBoi
Gigi.F LunaPark drumroll7 greenBean jujuM Kumo_3 FivePast MapleFlow izzy_ys OatMilkTea
Pho123 CocoaWisp Chilli_J BeanSprout Haruko8 Leon.hk GrayDrift oilpastel NorthStarL NoonKite
CactusBop LimeSiu DeerCross Yuki_k AntennaW FM_88 banana_cat Ollie_Y cloverleaf rhea.L
MakWing denimblue NoriBowl faye_77 SaffronP chewyMint KoalaInk LittleDuo myraB Thunder_27
PineStar kyoto_J plum_rice TheoLo TurtleBell kai_mirage melrose PepperSiu ricky_ic PicnicLemon
Dodo_98 EchoTrail bluepeach Kiki_sky Oolong88 Yuto.Z mosscloud OceanEyes Zane_k chan.kei
Mani_G IrisCat tangyuan_2 YuzuMoon LeafTea_5 orangeDoor IslandBob tara21 RumiWan kingfisher8
WinnieH CloudLoop soya_milk Tess_K KojiA eightbamboo Nougat25 firelight.Z ShellTea1 Juno_S`.split(/\s+/)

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
