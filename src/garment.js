import {DataTexture,SRGBColorSpace} from 'three'
import {animalTones} from './animal-palette.js'

export function garmentPalette(){
  const data=new Uint8Array(16*animalTones.length*4)
  let at=0
  for(const row of animalTones)for(const rgb of row){
    data[at++]=rgb>>16
    data[at++]=rgb>>8
    data[at++]=rgb
    data[at++]=255
  }
  const sheet=new DataTexture(data,16,animalTones.length)
  sheet.colorSpace=SRGBColorSpace
  sheet.needsUpdate=true
  return sheet
}

export const garmentMotion=`
      vec3 garmentOffset=vec3(0.);
      bool streamer=textile.z>13.5&&textile.z<14.5&&textile.w<.5;
      bool wagging=textile.z>28.5&&textile.z<29.5;
      if(streamer||(textile.z>27.5&&textile.z<29.5)){
        float lengthwise=clamp(textile.x,0.,1.);
        float weight=lengthwise*lengthwise*(2.-lengthwise);
        float breeze=suitTime*2.16+outfit.w*6.28;
        if(textile.z<28.5){
          float ripple=breeze*1.27-lengthwise*4.28;
          float bend=breeze-lengthwise*2.41;
          vec2 swing=vec2(.021*sin(ripple)+.006*sin(ripple*2.08+.6),.016*cos(bend));
          float amplitude=streamer?.69:1.;
          garmentOffset.yz=weight*swing*amplitude;
          vec2 gradient=vec2(-4.28*(.021*cos(ripple)+.01248*cos(ripple*2.08+.6)),.03856*sin(bend));
          vec2 slope=swing*lengthwise*(4.-3.*lengthwise)+weight*gradient;
          if(streamer){
            float reach=leadCuts[identity].w;
            float drop=.351*(1.-reach);
            garmentOffset.xz+=(position.xz-vec2(-.06,.065))*(reach-1.);
            garmentOffset.y-=weight*drop;
            slope.y*=amplitude;
            slope.x=slope.x*amplitude-lengthwise*(4.-3.*lengthwise)*drop;
            objectNormal.xz/=reach;
            objectNormal.x+=dot(slope,objectNormal.yz)/(.395*reach);
          }else objectNormal.x-=sign(position.x)*dot(slope,objectNormal.yz)/.426;
        }else{
          int pet=clamp(int(outfit.z+.5)-8,0,10);
          vec4 rhythm=tailWaves[pet];
          float beat=suitTime*rhythm.x+outfit.w*6.283185+.493*float(pet);
          float latency=.87+.114*rhythm.x;
          float delayed=beat-lengthwise*latency;
          float drag=sin(delayed)-sin(beat);
          vec3 follow=vec3(.016,.0,-.026*rhythm.w);
          vec3 swing=follow*drag+vec3(.0,.017*cos(delayed-.58),.0);
          vec3 slope=latency*(-follow*cos(delayed)+vec3(.0,.017*sin(delayed-.58),.0));
          vec3 tangent=travel;
          vec3 drift=weight*rhythm.y*swing;
          garmentOffset=drift-tangent*dot(tangent,drift);
          vec3 tilt=(lengthwise*(4.-3.*lengthwise)*swing+weight*slope)*rhythm.y/rhythm.z;
          objectNormal-=tangent*dot(tilt,objectNormal);
        }
      }else if(outfit.z<7.5){
        vec4 cut=leadCuts[identity];
        if(abs(textile.w-2.)<.1){
          float u=(position.y+.112)/.117;
          float v=(position.y-.112)/.144;
          float pinch=cut.y*exp(-u*u),chest=cut.x*exp(-v*v);
          garmentOffset.x=position.x*(chest-pinch);
          objectNormal.x/=1.+chest-pinch;
          objectNormal.y-=objectNormal.x*position.x*2.*(u*pinch/.117-v*chest/.144);
        }else if(abs(textile.w-3.)<.1){
          garmentOffset.xz=(cut.z-1.)*position.xz;
          objectNormal.xz/=cut.z;
        }else if(role>13.5&&role<14.5){
          float opening=.56*cut.x;
          garmentOffset.xz=opening*position.xz;
          garmentOffset.y=-.059*(1.-cut.w)*smoothstep(.17,.29,position.y);
          objectNormal.xz/=1.+opening;
        }
      }
`

export const garmentTint=`
      if(role>13.5&&role<16.5){
        int layer=int(role+.5)-14;
        vec3 base=layer==0?scarfTones[identity]:leadTones[layer+(identity>=4?3:0)];
        if(outfit.x>.5){
          if(layer==0)base=mix(chosen,vec3(1.),.074);
          else if(layer==1)base=vec3(.017,.019,.028)+.41*chosen;
          else base=chosen;
        }else if(studioLight>.5){
          if(layer==0)base*=.735;
          else if(identity>=4)base*=layer==1?vec3(.61,.677,.84):vec3(.69,.61,.747);
        }
        vColor.rgb*=base;
      }else if(role>16.5){
        int slot=clamp(int(role+.5)-17,0,15);
        int wearer=clamp(int(outfit.z+.5)-8,0,11);
        vec3 swatch=texelFetch(garmentTones,ivec2(slot,wearer),0).rgb;
        if(outfit.x>.5&&(slot<2||slot==6||slot==8)){
          vec3 luma=vec3(.2126,.7152,.0722);
          float weight=clamp(sqrt((.02+dot(swatch,luma))/(.02+dot(chosen,luma))),.34,1.65);
          vec3 dyed=chosen*mix(1.,weight,.68);
          if(slot==1)dyed=mix(dyed,vec3(.18),.12);
          swatch=mix(swatch,dyed,slot<2?.89:.65);
        }
        vColor.rgb*=swatch;
        #ifdef USE_INSTANCING
        if(studioLight>.5){
          vec3 surface=(instanceMatrix*vec4(position,1.)).xyz;
          vec3 delta=studioHead-surface;
          float below=smoothstep(.04,.19,delta.y);
          float contact=1.-smoothstep(.19,.48,length(delta));
          vec3 axis=mat3(instanceMatrix)*normal;
          axis*=inversesqrt(max(.00001,dot(axis,axis)));
          float underside=clamp(.55+.45*axis.y,0.,1.);
          float shade=below*contact*(.19+.36*underside);
          for(int arm=0;arm<4;arm+=2){
            vec3 elbow=studioSleeves[arm]-surface;
            vec3 reach=studioSleeves[arm+1]-studioSleeves[arm];
            float t=clamp(-dot(elbow,reach)/max(.001,dot(reach,reach)),0.,1.);
            vec3 nearest=elbow+t*reach;
            float facing=smoothstep(.001,.085,dot(nearest,axis));
            float falloff=1.-smoothstep(.096,.259,length(nearest));
            shade+=.392*facing*falloff;
          }
          vColor.rgb*=1.-min(.69,shade);
        }
        #endif
      }
`

export const garmentSurface=`
        float fabricHeight=0.,leather=0.,furTrim=0.,hardware=0.;
        float roughBase=finish.w;
        if(role>13.5){
          int tag=int(role+.5);
          bool scarf=tag==14||tag==20||tag==28;
          bool knit=tag==25;
          bool fabric=tag==16||tag==17||tag==18||tag==23||scarf||knit;
          bool hide=tag==15||tag==21||tag==22||tag==24;
          bool fur=tag==27||tag==29||tag==30;
          vec2 cloth=vec2(localMm.x+.61*localMm.z,localMm.y-.29*localMm.z);
          float closeUp=1.-smoothstep(2.1,7.4,pixel);
          if(fabric||hide){
            float grainMap=outfitMapsReady?texture2D(clothMap,cloth/(hide?198.:scarf?245.:336.)).r:.445;
            weave=clamp(grainMap-.445,-.29,.32);
            float edgeX=min(panel.x,panel.z),edgeY=min(panel.y,panel.w);
            float along=edgeX<edgeY?panel.y:panel.x;
            float broad=smoothstep(12.,20.,min(panel.x+panel.z,panel.y+panel.w));
            float width=.61+pixel*.46;
            float seam=exp(-abs(gap-4.7)/width)*broad*closeUp;
            float stitch=1.-smoothstep(.23,.34+min(.15,pixel*.05),abs(fract(along*.111)-.5));
            float dart=seam*(.29-.44*stitch);
            diffuseColor.rgb*=1.-dart;
            diffuseColor.rgb+=seam*stitch*vec3(.022,.016,.011);
            if(fabric){
              woven=1.;
              if(tag==14&&thread.y<.5){
                float hem=abs(idPortrait.y);
                float gradient=clamp(fwidth(idPortrait.y),.012,.23);
                float stripe=1.-smoothstep(.052,.052+gradient,abs(hem-.784));
                float trim=(.097+.903*idPortrait.z)*stripe*closeUp;
                diffuseColor.rgb=mix(diffuseColor.rgb,sqrt(diffuseColor.rgb),trim*.77);
              }
              float wale=sin(cloth.x*1.17+.072*cloth.y);
              float spun=sin((cloth.x+cloth.y*.59)*2.14);
              float wool=knit?wale*.15:spun*.051;
              float ridges=(knit?1.-smoothstep(.86,2.6,pixel):1.-smoothstep(.59,1.59,pixel))*wool;
              float folds=sin(.042*cloth.x-.075*cloth.y+.73*sin(.081*cloth.x+.024*cloth.y));
              float pleat=sin(.032*cloth.y+1.44*folds+.031*cloth.x);
              float press=pow(max(0.,-pleat*folds),3.);
              float drape=.078*folds+.054*pleat-.205*press;
              diffuseColor.rgb*=1.+weave*(scarf?.46:.61)+ridges+drape*closeUp;
              fabricHeight=.36*weave+.93*wool+6.5*drape;
              roughBase=(knit?.79:scarf?.591:.622)-.075*studioLight;
            }else{
              leather=1.;
              diffuseColor.rgb*=1.+weave*.29;
              roughBase=(tag==15?.577:tag==24?.374:.427)-.05*studioLight;
              fabricHeight=(tag==15?.146:.335)*weave;
            }
          }else if(fur){
            furTrim=1.;
            vec2 path=cloth*.00427;
            if(tag==29){
              float arc=atan(abs(idPortrait.y)+.00001,idPortrait.x);
              path=vec2(.359*arc,-4.22*idPortrait.z);
            }
            float strands=coatGrain(path,closeUp);
            diffuseColor.rgb*=1.+.192*strands+.094*grain;
            fabricHeight=.136*strands;
            roughBase=.86;
          }else if(tag==31){
            hardware=1.;
            roughBase=.29;
          }else if(tag==26){
            roughBase=.33;
            emission=max(emission,.24);
          }else roughBase=.42;
        }else`

export const garmentNormal=`
        if(role>13.5){
          vec2 slope=vec2(dFdx(fabricHeight),dFdy(fabricHeight))/max(pixel,.42);
          vec3 bump=vec3(clamp(slope,vec2(-.19),vec2(.19))*(1.-smoothstep(2.4,7.6,pixel)),0.);
          normal=normalize(normal-bump+normal*dot(bump,normal));
          if(studioLight>.5){
            float key=smoothstep(-.33,.8,dot(normal,vec3(-.469,.578,.668)));
            diffuseColor.rgb*=mix(vec3(.568,.63,.74),vec3(1.09,1.054,1.025),key);
            if(role<14.5&&thread.y>.5){
              float inner=smoothstep(221.,298.,localMm.y)*(1.-smoothstep(69.,146.,length(localMm.xz)));
              diffuseColor.rgb*=1.-.419*inner;
            }
          }
        }else`

export const garmentSheen=`
        if(role>13.5){
          vec3 rootColor=sqrt(max(diffuseColor.rgb,vec3(0.)));
          float soft=furTrim*.163+woven*.081+leather*.036;
          totalEmissiveRadiance+=rootColor*soft*rim;
          if(studioLight>.5){
            float sun=.68*suitTime;
            vec3 card=normalize(vec3(.94+.18*sin(sun),.63+.19*cos(sun*.75),-.23));
            float golden=smoothstep(-.31,.9,dot(card,normal));
            float skim=pow(1.-clamp(dot(normal,viewer),0.,1.),1.58);
            float sweep=smoothstep(.29,.96,dot(card,normal));
            vec3 amber=vec3(1.,.392,.085);
            vec3 fringe=mix(vec3(.28,.475,.938),amber,golden);
            totalEmissiveRadiance+=fringe*rim*(.132+.27*rootColor);
            totalEmissiveRadiance+=amber*sweep*skim*(.34+.28*rootColor);
            if(hardware+leather>.5){
              vec3 pole=reflect(-viewer,normal);
              float strip=1.-smoothstep(.05,.24,abs(pole.y-.47+.24*pole.x));
              float skyCard=smoothstep(.15,.71,pole.y);
              vec3 box=mix(vec3(.096,.058,.043),vec3(.64,.74,.89),skyCard);
              totalEmissiveRadiance+=(box+.845*strip)*(hardware*.56*rootColor+leather*(role<16.5?.021:.044));
            }
          }
        }`
