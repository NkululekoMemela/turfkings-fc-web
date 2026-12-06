const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
test('native match layout keeps scores, sides, goal scorers and dismissal distinct',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'fanm-match-layout-'));
 const root=path.join(__dirname,'../android/app/src/main/java/com/fiveasidesnearme/app');
 const source=fs.readFileSync(path.join(root,'FanmMatchNotificationLayout.java'),'utf8');
 const ids=[...new Set([...source.matchAll(/R\.id\.([a-z_]+)/g)].map(x=>x[1]))];
 const files={
 'android/app/PendingIntent.java':'package android.app;public class PendingIntent {}',
 'android/content/Context.java':'package android.content;public class Context {public String getPackageName(){return "test";}}',
 'android/graphics/Bitmap.java':'package android.graphics;public class Bitmap {}',
 'android/view/View.java':'package android.view;public class View {public static final int GONE=8,VISIBLE=0;}',
 'android/widget/RemoteViews.java':`package android.widget;public class RemoteViews {public java.util.Map<Integer,String> text=new java.util.HashMap<>();public java.util.Map<Integer,Integer> visibility=new java.util.HashMap<>();public RemoteViews(String p,int layout){}public void setTextViewText(int id,CharSequence s){text.put(id,s.toString());}public void setContentDescription(int id,String s){}public void setImageViewBitmap(int id,android.graphics.Bitmap b){}public void setViewVisibility(int id,int v){visibility.put(id,v);}public void setOnClickPendingIntent(int id,android.app.PendingIntent p){}}`,
 'androidx/core/app/NotificationCompat.java':'package androidx.core.app;public class NotificationCompat {public static class DecoratedCustomViewStyle {}public static class Builder {public Builder setStyle(DecoratedCustomViewStyle s){return this;}public Builder setCustomContentView(android.widget.RemoteViews v){return this;}public Builder setCustomBigContentView(android.widget.RemoteViews v){return this;}public Builder setCustomHeadsUpContentView(android.widget.RemoteViews v){return this;}}}',
 'org/json/JSONObject.java':'package org.json;public class JSONObject {java.util.Map<String,String> values=new java.util.HashMap<>();public JSONObject put(String k,String v){values.put(k,v);return this;}public String optString(String k){return optString(k,"");}public String optString(String k,String fallback){return values.getOrDefault(k,fallback);}}',
 'com/fiveasidesnearme/app/R.java':`package com.fiveasidesnearme.app;public class R {public static class layout {public static int fanm_match_expanded=1,fanm_match_compact=2;}public static class id {${ids.map((id,i)=>`public static int ${id}=${i+1};`).join('')}}}`,
 'com/fiveasidesnearme/app/FanmNotificationPresenter.java':'package com.fiveasidesnearme.app;public class FanmNotificationPresenter {static android.graphics.Bitmap sourcePlaceholder(String n){return new android.graphics.Bitmap();}}',
 'com/fiveasidesnearme/app/FanmMatchNotificationLayout.java':source,
 'com/fiveasidesnearme/app/FanmScorePolicy.java':fs.readFileSync(path.join(root,'FanmScorePolicy.java'),'utf8'),
 'com/fiveasidesnearme/app/LayoutCheck.java':`package com.fiveasidesnearme.app;
import org.json.JSONObject;import android.widget.RemoteViews;
public class LayoutCheck {
 static void equal(Object actual,Object expected){if(!java.util.Objects.equals(actual,expected))throw new AssertionError(actual+" != "+expected);}
 public static void main(String[] args){
  android.content.Context context=new android.content.Context();android.app.PendingIntent close=new android.app.PendingIntent();
  JSONObject data=new JSONObject().put("type","field_live_score").put("homeName","Turf Kings FC").put("awayName","Zee Ladies FC").put("goalsA","0").put("goalsB","0").put("phase","first_half").put("venueName","Wynberg MM");
  if(!FanmMatchNotificationLayout.supports(data))throw new AssertionError();
  RemoteViews small=FanmMatchNotificationLayout.create(context,data,false,close),big=FanmMatchNotificationLayout.create(context,data,true,close);
  equal(small.text.get(R.id.fanm_score_number),"0 – 0");equal(small.text.get(R.id.fanm_score_home),"TKF");
  equal(big.text.get(R.id.fanm_score_home),"Turf Kings FC");equal(big.text.get(R.id.fanm_score_away),"Zee Ladies FC");
  equal(big.text.get(R.id.fanm_match_venue),"Wynberg MM");equal(big.text.get(R.id.fanm_score_phase),"First half");
  equal(small.visibility.get(R.id.fanm_score_close),8);equal(big.visibility.get(R.id.fanm_score_close),0);
  data.put("goalScorer","Nkululeko Memela").put("goalSide","home").put("goalMinute","23");
  big=FanmMatchNotificationLayout.create(context,data,true,close);equal(big.text.get(R.id.fanm_match_goal),"Goal · Nkululeko Memela · 23′");equal(big.visibility.get(R.id.fanm_match_goal),0);
  data.put("goalSide","unknown");big=FanmMatchNotificationLayout.create(context,data,true,close);equal(big.visibility.get(R.id.fanm_match_goal),8);
  JSONObject invitation=new JSONObject().put("homeClubName","Home Club").put("awayClubName","Away Club").put("kickoffLabel","19:00").put("matchStatusLabel","Invitation");
  small=FanmMatchNotificationLayout.create(context,invitation,false,null);equal(small.text.get(R.id.fanm_score_number),"19:00");equal(small.visibility.get(R.id.fanm_score_close),8);
  invitation.put("kickoffLabel","");small=FanmMatchNotificationLayout.create(context,invitation,false,null);equal(small.text.get(R.id.fanm_score_number),"VS");
  if(FanmMatchNotificationLayout.supports(new JSONObject()))throw new AssertionError();
 }
}`,
 };
 try {
  for(const [name,body] of Object.entries(files)){const target=path.join(temp,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,body);}
  const args=['-encoding','UTF-8','-d',temp,...Object.keys(files).map(name=>path.join(temp,name))];
  try {execFileSync('javac',args,{stdio:'pipe'});} catch(error) {if(error.code!=='ENOENT')throw error;execFileSync('java',['com.sun.tools.javac.Main',...args],{stdio:'pipe'});}
  execFileSync('java',['-cp',temp,'com.fiveasidesnearme.app.LayoutCheck'],{stdio:'pipe'});
  for(const name of ['compact','expanded']){
   const xml=fs.readFileSync(path.join(__dirname,'../android/app/src/main/res/layout/fanm_match_'+name+'.xml'),'utf8');
   for(const id of ['fanm_score_home','fanm_score_away','fanm_score_number','fanm_score_phase','fanm_score_home_logo','fanm_score_away_logo','fanm_score_close'])assert(xml.includes('@+id/'+id));
  }
 } finally {fs.rmSync(temp,{recursive:true,force:true});}
});
