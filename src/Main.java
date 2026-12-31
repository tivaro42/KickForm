package io.kickform.two;
import android.app.Activity;
import android.os.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.view.WindowInsets;
import android.security.keystore.*;
import android.util.Base64;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import java.security.KeyStore;
import java.net.*;
import java.io.*;
import java.util.concurrent.*;
import org.json.JSONObject;

public class Main extends Activity {
 WebView web;
 ExecutorService pool=Executors.newFixedThreadPool(3);
 public void onCreate(Bundle b){
  super.onCreate(b);
  FrameLayout root=new FrameLayout(this);
  web=new WebView(this);
  root.addView(web);
  if(Build.VERSION.SDK_INT>=30){
   getWindow().setDecorFitsSystemWindows(false);
   root.setOnApplyWindowInsetsListener((v,i)->{
    android.graphics.Insets s=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
    v.setPadding(s.left,s.top,s.right,s.bottom);return WindowInsets.CONSUMED;
   });
  }else root.setFitsSystemWindows(true);
  setContentView(root);
  web.getSettings().setJavaScriptEnabled(true);
  web.getSettings().setAllowContentAccess(false);
  web.setWebViewClient(new WebViewClient(){public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}});
  web.addJavascriptInterface(new Bridge(),"Device");
  web.loadUrl("file:///android_asset/index.html");
 }
 public void onBackPressed(){web.evaluateJavascript("back()",x->{if(!"true".equals(x))finish();});}
 public void onDestroy(){pool.shutdownNow();web.destroy();super.onDestroy();}
 private String pendingFile,passphrase;
 private void fileMessage(String msg){
  runOnUiThread(()->{if(!isDestroyed())web.evaluateJavascript("fileResult("+JSONObject.quote(msg)+")",null);});
 }
 private byte[] crypt(byte[] data,String pass,boolean encrypt)throws Exception{
  java.security.SecureRandom rng=new java.security.SecureRandom();
  byte[] salt=new byte[16],iv=new byte[12];
  if(encrypt){rng.nextBytes(salt);rng.nextBytes(iv);}
  else{
   if(data.length<48 || !new String(data,0,4,"UTF-8").equals("KFB1"))throw new IOException();
   System.arraycopy(data,4,salt,0,16);System.arraycopy(data,20,iv,0,12);
  }
  javax.crypto.spec.PBEKeySpec spec=new javax.crypto.spec.PBEKeySpec(pass.toCharArray(),salt,600000,256);
  SecretKey k=new javax.crypto.spec.SecretKeySpec(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded(),"AES");
  spec.clearPassword();
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
  c.init(encrypt?Cipher.ENCRYPT_MODE:Cipher.DECRYPT_MODE,k,new GCMParameterSpec(128,iv));
  if(!encrypt)return c.doFinal(data,32,data.length-32);
  ByteArrayOutputStream out=new ByteArrayOutputStream();
  out.write("KFB1".getBytes("UTF-8"));out.write(salt);out.write(iv);out.write(c.doFinal(data));
  return out.toByteArray();
 }
 protected void onActivityResult(int code,int result,android.content.Intent intent){
  super.onActivityResult(code,result,intent);
  if(code<40||code>42)return;
  String pass=passphrase,inputFile=pendingFile;passphrase=null;pendingFile=null;
  if(result!=RESULT_OK||intent==null||inputFile==null){fileMessage("Cancelled");return;}
  pool.execute(()->{
   try{
    String content=inputFile;
    if(code==42){
     try(InputStream in=getContentResolver().openInputStream(intent.getData())){
      ByteArrayOutputStream buf=new ByteArrayOutputStream();byte[] tmp=new byte[8192];int n;
      while((n=in.read(tmp))!=-1){buf.write(tmp,0,n);if(buf.size()>16000000)throw new IOException();}
      String json=new String(crypt(buf.toByteArray(),pass,false),"UTF-8");
      JSONObject obj=new JSONObject(json);
      if(obj.optInt("format")!=4)throw new IOException();
      // Import only records authenticated by this installation's backup key.
      String stamp=obj.getString("stamp");
      String payload=obj.getString("payload");
      Cipher auth=Cipher.getInstance("AES/GCM/NoPadding");
      auth.init(Cipher.DECRYPT_MODE,new Bridge().key(),new GCMParameterSpec(128,Base64.decode(obj.getString("nonce"),2)));
      auth.updateAAD(payload.getBytes("UTF-8"));
      auth.doFinal(Base64.decode(stamp,2));
      if(!new Bridge().save(payload))throw new IOException();
      runOnUiThread(()->web.reload());
     }
    }else{
     if(code==41){
      Cipher auth=Cipher.getInstance("AES/GCM/NoPadding");
      auth.init(Cipher.ENCRYPT_MODE,new Bridge().key());
      auth.updateAAD(content.getBytes("UTF-8"));
      content=new JSONObject().put("format",4).put("payload",content)
        .put("nonce",Base64.encodeToString(auth.getIV(),2)).put("stamp",Base64.encodeToString(auth.doFinal(),2)).toString();
     }
     byte[] bytes=content.getBytes("UTF-8");
     if(code==41)bytes=crypt(bytes,pass,true);
     try(OutputStream out=getContentResolver().openOutputStream(intent.getData(),"wt")){out.write(bytes);}
     fileMessage("Saved");
    }
   }catch(Exception e){fileMessage("Could not process file. Check the password, installation and file access.");}
  });
 }
 class Bridge {
  @JavascriptInterface public void documents(int code,String data,String pass){
   if(code<40||code>42||(code!=40&&pass.length()<12))return;
   runOnUiThread(()->{
    if(pendingFile!=null)return;
    pendingFile=data;passphrase=pass;
    android.content.Intent i=new android.content.Intent(code==42?android.content.Intent.ACTION_OPEN_DOCUMENT:android.content.Intent.ACTION_CREATE_DOCUMENT);
    i.addCategory(android.content.Intent.CATEGORY_OPENABLE);
    i.setType(code==40?"text/csv":code==42?"*/*":"application/octet-stream");
    if(code!=42)i.putExtra(android.content.Intent.EXTRA_TITLE,code==40?"Kickform.csv":"Kickform.kfb");
    try{startActivityForResult(i,code);}catch(Exception e){pendingFile=passphrase=null;fileMessage("No file picker available");}
   });
  }
  @JavascriptInterface public void allowNews(){
   if(Build.VERSION.SDK_INT>=33)runOnUiThread(()->requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},51));
  }
  @JavascriptInterface public void news(String message){
   try{
    android.app.NotificationManager nm=getSystemService(android.app.NotificationManager.class);
    nm.createNotificationChannel(new android.app.NotificationChannel("games","Match updates",android.app.NotificationManager.IMPORTANCE_DEFAULT));
    android.app.PendingIntent tap=android.app.PendingIntent.getActivity(Main.this,0,new android.content.Intent(Main.this,Main.class).addFlags(android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP),android.app.PendingIntent.FLAG_IMMUTABLE);
    nm.notify(message.hashCode(),new android.app.Notification.Builder(Main.this,"games").setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("Kickform").setContentText(message).setContentIntent(tap).setAutoCancel(true).build());
   }catch(Exception ignored){}
  }

  SecretKey key()throws Exception{
   KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
   if(ks.containsAlias("local"))return (SecretKey)ks.getKey("local",null);
   KeyGenerator g=KeyGenerator.getInstance("AES","AndroidKeyStore");
   g.init(new KeyGenParameterSpec.Builder("local",KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());
   return g.generateKey();
  }
  @JavascriptInterface public boolean save(String s){
   try{
    Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());
    return getPreferences(0).edit().putString("data",Base64.encodeToString(c.doFinal(s.getBytes("UTF-8")),2)).putString("iv",Base64.encodeToString(c.getIV(),2)).commit();
   }catch(Exception e){return false;}
  }
  @JavascriptInterface public boolean wipe(){
   try{
    if(!getPreferences(0).edit().clear().commit())return false;
    KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
    store.deleteEntry("local");return true;
   }catch(Exception e){return false;}
  }
  @JavascriptInterface public String read(){
   try{
    if(!getPreferences(0).contains("data"))return "{}";
    Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(getPreferences(0).getString("iv",""),2)));
    return new String(c.doFinal(Base64.decode(getPreferences(0).getString("data",""),2)),"UTF-8");
   }catch(Exception e){return "";}
  }
  @JavascriptInterface public void fetch(int id,String path,String token,String body,String gateway,String access){
   pool.execute(()->{
    HttpURLConnection c=null;String result;
    try{
     boolean feed=path.equals("schedule"),csv=feed||path.matches("[0-9]{4}/(E[0-3]|D1|I1|F1|SP1|N1|P1)"),ai=path.equals("ai");
     boolean shared=!csv&&!gateway.isEmpty();
     if(shared&&(!gateway.matches("https://[A-Za-z0-9.-]+")||access.length()<32))throw new IOException();
     URL u=new URL(shared?gateway+"/v1/"+path:feed?"https://football-data.co.uk/fixtures.csv":csv?"https://football-data.co.uk/mmz4281/"+path+".csv":ai?"https://api.openai.com/v1/chat/completions":"https://v3.football.api-sports.io/"+path);
     c=(HttpURLConnection)u.openConnection();c.setInstanceFollowRedirects(csv);c.setConnectTimeout(12000);c.setReadTimeout(35000);
     if(shared)c.setRequestProperty("Authorization","Bearer "+access);
     if(shared&&path.equals("preferences"))c.setRequestMethod("PUT");
     if(ai||shared&&path.equals("preferences")){
      if(!shared)c.setRequestProperty("Authorization","Bearer "+token);c.setRequestProperty("Content-Type","application/json");c.setDoOutput(true);
      try(OutputStream o=c.getOutputStream()){o.write(body.getBytes("UTF-8"));}
     }else if(!csv&&!shared)c.setRequestProperty("x-apisports-key",token);
     int code=c.getResponseCode();
     if(code!=200)result="{\"error\":\"HTTP "+code+"\"}";
     else try(BufferedReader r=new BufferedReader(new InputStreamReader(c.getInputStream(),"UTF-8"))){
      StringBuilder buf=new StringBuilder();String line;
      while((line=r.readLine())!=null){
       if(csv)buf.append(line).append('\n');
       else buf.append(line);
      }
      result=new JSONObject().put("raw",buf.toString()).put("left",c.getHeaderField("x-ratelimit-requests-remaining")).toString();
     }
    }catch(Exception ex){result="{\"error\":\"Connection failed\"}";}finally{if(c!=null)c.disconnect();}
    String js="receive("+id+","+JSONObject.quote(result)+")";
    runOnUiThread(()->{if(!isDestroyed())web.evaluateJavascript(js,null);});
   });
  }
 }
}
