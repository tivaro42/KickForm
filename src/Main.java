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
 class Bridge {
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
  @JavascriptInterface public String read(){
   try{
    if(!getPreferences(0).contains("data"))return "{}";
    Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(getPreferences(0).getString("iv",""),2)));
    return new String(c.doFinal(Base64.decode(getPreferences(0).getString("data",""),2)),"UTF-8");
   }catch(Exception e){return "";}
  }
  @JavascriptInterface public void fetch(int id,String path,String token,String body){
   pool.execute(()->{
    HttpURLConnection c=null;String result;
    try{
     boolean feed=path.equals("schedule"),csv=feed||path.matches("[0-9]{4}/(E[0-3]|D1|I1|F1|SP1|N1|P1)"),ai=path.equals("ai");
     URL u=new URL(feed?"https://football-data.co.uk/fixtures.csv":csv?"https://football-data.co.uk/mmz4281/"+path+".csv":ai?"https://api.openai.com/v1/chat/completions":"https://v3.football.api-sports.io/"+path);
     c=(HttpURLConnection)u.openConnection();c.setInstanceFollowRedirects(csv);c.setConnectTimeout(12000);c.setReadTimeout(35000);
     if(ai){
      c.setRequestProperty("Authorization","Bearer "+token);c.setRequestProperty("Content-Type","application/json");c.setDoOutput(true);
      try(OutputStream o=c.getOutputStream()){o.write(body.getBytes("UTF-8"));}
     }else if(!csv)c.setRequestProperty("x-apisports-key",token);
     int code=c.getResponseCode();
     if(code!=200)result="{\"error\":\"HTTP "+code+"\"}";
     else try(BufferedReader r=new BufferedReader(new InputStreamReader(c.getInputStream(),"UTF-8"))){
      StringBuilder buf=new StringBuilder();String line;
      while((line=r.readLine())!=null){
       if(feed)buf.append(line).append('\n');else if(csv){String[] f=line.split(",",8);if(f.length>=7)for(int j=0;j<7;j++)buf.append(f[j]).append(j==6?'\n':',');}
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
