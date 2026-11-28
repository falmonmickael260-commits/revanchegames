import React,{useState} from 'react';
import {ActivityIndicator,Image,Pressable,StyleSheet,Text,View,StatusBar} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
const origin='https://revanchegames.com';
const source={uri:origin+'/'};
const allowed=url=>{try{return ['https://revanchegames.com','https://www.revanchegames.com'].includes(new URL(url).origin)}catch{return false}};
const canNavigate=request=>request.isTopFrame===false ? request.url==='about:blank'||request.url.startsWith('https://') : allowed(request.url);
export default function App(){
 const [loading,setLoading]=useState(true),[error,setError]=useState(false),[key,setKey]=useState(0);
 return <SafeAreaProvider><SafeAreaView style={s.root}><StatusBar barStyle="light-content"/>
 <Text style={s.badge}>REVANCHE GAMES · TEST IPHONE</Text>
 <WebView key={key} source={source} style={s.web} originWhitelist={['https://*']} onShouldStartLoadWithRequest={canNavigate} onLoadEnd={()=>setLoading(false)} onError={()=>{setLoading(false);setError(true)}} onHttpError={e=>{if(allowed(e.nativeEvent.url)){setLoading(false);setError(true)}}} onContentProcessDidTerminate={()=>{setLoading(false);setError(true)}} javaScriptEnabled domStorageEnabled allowsInlineMediaPlayback allowsBackForwardNavigationGestures setSupportMultipleWindows={false}/>
 {(loading||error)&&<View style={s.overlay}><Image source={require('../public/icons/icon-512.png')} style={s.logo}/><Text style={s.title}>REVANCHE GAMES</Text><Text style={s.subtitle}>{error?'Connexion indisponible':'Entre dans l’arène…'}</Text>{error?<Pressable style={s.button} onPress={()=>{setError(false);setLoading(true);setKey(k=>k+1)}}><Text style={s.buttonText}>Réessayer</Text></Pressable>:<ActivityIndicator color="#f0c98e" size="large"/>}<Text style={s.note}>Prototype iPhone · plateforme officielle · aucun achat pendant le test</Text></View>}
 </SafeAreaView></SafeAreaProvider>;
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:'#10091b'},web:{flex:1,backgroundColor:'#10091b'},badge:{textAlign:'center',color:'#f0c98e',fontSize:10,fontWeight:'800',padding:6},overlay:{...StyleSheet.absoluteFillObject,backgroundColor:'#140b23',alignItems:'center',justifyContent:'center',gap:15,padding:24},logo:{width:110,height:110,borderRadius:24},title:{fontSize:25,fontWeight:'900',color:'#ffe2ae',textAlign:'center'},subtitle:{fontSize:14,color:'#d5bde8'},note:{fontSize:11,color:'#ac93c1',textAlign:'center'},button:{backgroundColor:'#e9c88d',borderRadius:12,padding:12},buttonText:{color:'#21112f',fontWeight:'800'}});
