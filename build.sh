set -eu
export PATH=${TOOLS:-/tmp/android-15}:$PATH
jar=${ANDROID_JAR:-/tmp/android-35/android.jar}
out=$(mktemp -d)
mkdir "$out/classes" "$out/dex"
aapt2 compile --dir src/res -o "$out/res.zip"
aapt2 link -I "$jar" --manifest src/AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 35 -A src/assets -o "$out/base.apk" "$out/res.zip"
java -jar "${ECJ:-/tmp/ecj.jar}" -1.8 -classpath "$jar" -d "$out/classes" src/Main.java
d8 --lib "$jar" --min-api 26 --output "$out/dex" "$out"/classes/io/kickform/two/*.class
zip -jq "$out/base.apk" "$out/dex/classes.dex"
zipalign -f 4 "$out/base.apk" "$out/app.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out Kickform.apk "$out/app.apk"
apksigner verify Kickform.apk
# Keep the launcher name stable across updates.
aapt dump badging Kickform.apk | grep -Fx "application-label:'Kickform'"
