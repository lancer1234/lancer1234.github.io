---
layout: post
permalink: /blog/google-glass-too-early/
note: NOTE 002
category: MAKOTO LAB
location: Taipei
title_zh: Google Glass，生不逢時
title_en: Google Glass, Born Too Early
title_ja: Google Glass、時代が早すぎたデバイス
description_zh: 從穿戴式設備的今天重新看 Google Glass：2012 的未來、2019 的 EE2、2023 的退場，以及我在 2025 買下 EE2 後做出 Makoto Glass 的理由。
description_en: Reconsidering Google Glass through today's wearables — from the 2012 vision and EE2 to the device I bought in 2025 and the Makoto Glass software I built for it.
description_ja: 現代のウェアラブルから Google Glass を見つめ直す。2012 年の未来像、2019 年の EE2、2023 年の終了、そして 2025 年に EE2 を購入して Makoto Glass を作った理由。
---

<div class="lang-zh" markdown="1">

> **Google Glass 不是失敗得太早，而是出生得太早。**

如果把時間倒回十幾年前，Google Glass 看起來像是一個過度樂觀的未來。

一副眼鏡，右眼前方懸著一塊小型透明顯示器；抬頭就能看到通知、導航、拍照、錄影，用語音控制，再透過手機和網路取得資訊。

2012 年 Google 公開 Project Glass 時，這些功能看起來幾乎像科幻電影裡的道具。Google I/O 的展示甚至安排跳傘、BMX 與垂降，把第一人稱畫面直接從 Glass 傳回會場。那是一場非常 Google 的發表：先把未來做出來，再問世界準備好了沒有。

今天再看，卻很難說它的方向真的錯了。

我們已經習慣讓 Apple Watch 顯示訊息與導航，習慣戴著 AirPods 接電話、叫語音助理，也逐漸接受 Meta Ray-Ban、AI Glasses 這類「眼鏡上有相機、有麥克風、能理解周遭環境」的產品。2025 年 Google 自己也再次公開 Android XR 智慧眼鏡原型：相機、麥克風、喇叭、與手機協同，以及可選的鏡片內顯示器，再把 Gemini 放進這個介面裡。

於是問題反而變成了：

**Google Glass 當年是真的失敗了，還是它只是比市場早了十年？**

<figure class="article-figure article-figure-wide">
  <img src="/assets/blog/wearable-ideas.svg" alt="Google Glass 的概念後來分散到智慧手錶、耳機、AI 眼鏡與 Android XR" loading="lazy">
  <figcaption>Glass 當年的核心想法沒有消失，只是被拆散到不同穿戴式裝置上。圖：MAKOTO LAB。</figcaption>
</figure>

## 一副在 2012 年出現的「未來眼鏡」

Google 在 2012 年公開 Project Glass，隔年開始讓開發者與早期使用者接觸 Explorer Edition。

它真正特別的地方，不只是把 Android 塞進眼鏡裡，而是它對「電腦」這件事情的想像。

Glass 並不是要讓使用者一直盯著螢幕。

它的核心其實更接近今天所說的 **glanceable computing**：資訊只在需要的時候短暫出現。天氣、訊息、導航、拍照、視訊、搜尋，都被壓縮成幾秒鐘就能完成的互動。Google 後來在 Enterprise Edition 的說明裡，也把這類互動描述成 glanceable assistance——快速瞄一眼、取得需要的資訊，再把注意力放回眼前的世界。

這個概念到今天仍然沒有過時。

問題是，當年的其他條件幾乎都還沒有跟上。

電池容量有限、處理器發熱與功耗明顯、行動網路與雲端服務遠不如今天成熟；語音辨識雖然已經能用，但距離今天的大型語言模型與 AI Assistant 還有非常大的差距。

更重要的是，社會根本還沒有準備好接受「別人臉上有一顆一直朝著你的相機」。

Glass 最後甚至催生出「Glasshole」這個帶有嘲諷意味的詞。這不是單純的硬體問題，而是技術、設計與社會規範同時落後於產品概念。

<figure class="article-figure">
  <img src="https://upload.wikimedia.org/wikipedia/commons/8/8e/Google_Glass_Explorer_Edition.jpg" alt="Google Glass Explorer Edition" loading="lazy">
  <figcaption>Google Glass Explorer Edition。攝影：Ted Eytan，Wikimedia Commons，CC BY-SA 2.0。<a href="https://commons.wikimedia.org/wiki/File:Google_Glass_Explorer_Edition.jpg" target="_blank" rel="noreferrer">來源 ↗</a></figcaption>
</figure>

2015 年 1 月，Explorer Program 結束，原版 Glass 的消費市場銷售也停止。

如果故事停在這裡，它確實很像典型的 Google 墓園產品。

但 Glass 並沒有真正消失。

## Google Glass 沒有消失，只是躲進了工廠

Google 後來把 Glass 的方向從消費市場轉向企業。

這個轉變其實很合理。

一個普通人可能不需要整天把工作郵件投影在眼前，但一個正在維修機械的技師，可能非常需要在雙手都被占用時看到操作步驟；倉儲揀貨、醫療、製造、遠端協作，也都比「一般消費者全天戴著」更容易說明 Glass 的價值。

Google 後來把 Glass 定義為一種 **assisted reality wearable**，核心是讓工作人員能夠在雙手不中斷工作的情況下查看清單、指示與資訊，也能拍下第一人稱照片與影片。

2019 年，Google 推出了 **Glass Enterprise Edition 2，EE2**。

它和最早的 Explorer Edition 已經是完全不同世代的硬體。

EE2 採用 Qualcomm Snapdragon XR1 平台，搭載 3GB LPDDR4、32GB eMMC，執行 Android 8.1 AOSP；有 Wi-Fi、Bluetooth 5.0、8MP 相機、觸控板、IMU、USB-C，以及 640 × 360 的透明顯示器。

這點很重要。

因為它代表 EE2 並不是一件只能執行企業專用程式的封閉古董。它本質上依然是一台很特殊的 Android 電腦，而且可以透過熟悉的 Android 開發方式安裝 APK。

<figure class="article-figure article-figure-wide">
  <img src="/assets/blog/google-glass-timeline.svg" alt="Google Glass 從 2012 Project Glass 到 2025 Android XR 的時間線" loading="lazy">
  <figcaption>Project Glass、Enterprise Edition 2、官方退場，再到 Android XR。圖：MAKOTO LAB。</figcaption>
</figure>

## 2023，Google 再一次結束 Glass

2023 年 3 月 15 日，Google 正式停止販售 Glass Enterprise Edition，並在同年 9 月 15 日停止官方支援。

至此，從 2012 年公開概念算起，Google Glass 走過了超過十年。

但這種產品最有趣的地方，往往也是從原廠不再支援的時間點開始。

因為設備並沒有突然壞掉。

它只是失去了原廠替它定義用途的能力。

當原廠不再告訴你「這台設備應該拿來做什麼」，它反而重新變成一塊可以被重新定義的硬體。

## 2025，我買了一台 Glass EE2

我是在 2025 年買下現在這台 Google Glass Enterprise Edition 2。

一開始其實沒有什麼宏大的理由。

我只是一直對這種「失敗的未來產品」很有興趣，尤其是 Glass。

因為它不像很多十年前的科技產品那樣，一拿到手就明顯只剩年代感。EE2 戴在頭上時仍然非常輕，右眼前方的資訊不需要低頭，不會完全擋住視線；右側觸控板的滑動與點擊邏輯，即使放到現在也依然直覺。

真正讓我感受到年代的，不是硬體，而是軟體。

Glass 本身還能運作。它可以開機、連 Wi-Fi、連 Bluetooth、裝 APK、拍照、跑 Android App。

但它原本依賴的生態系已經逐漸消失。

尤其對我來說，最大的問題是 **iPhone 整合**。

對一個今天的穿戴式裝置來說，如果它無法自然地接收手機通知，也無法控制手機正在播放的音樂，那它就很難真正成為每天會戴著的東西。

我覺得最基本的事情其實只有兩個：

1. 手機來通知時，我不用掏手機。
2. 音樂正在播放時，我可以直接看到與控制它。

這也是我開始做 **Makoto Glass** 的原因。

## 我真正想補上的，其實不是 Launcher

Makoto Glass 最開始看起來可能像是一個 Google Glass 的自製 Launcher。

但對我來說，它真正重要的部分一直不是 Launcher。

而是 **ANCS 和 AMS**。

**ANCS（Apple Notification Center Service）** 是 Apple 提供給 Bluetooth Low Energy 配件使用的通知服務。

換句話說，我希望 Glass 可以直接從 iPhone 接收通知：訊息、App 通知、來電，以及對應的通知操作。

**AMS（Apple Media Service）** 則能讓外部 Bluetooth 裝置取得目前播放的歌曲資訊，並執行播放、暫停、上一首、下一首等控制。

這兩個協定本來就是設計給穿戴裝置與 Bluetooth 配件使用的，而這正好也是 Glass 本來應該扮演的角色。

於是我開始把它們整合進 EE2。

<figure class="article-figure article-figure-wide">
  <img src="/assets/blog/makoto-glass-bridge.svg" alt="Makoto Glass 透過 ANCS 與 AMS 直接連接 iPhone 的架構" loading="lazy">
  <figcaption>Makoto Glass 的核心不是把手機畫面搬到眼鏡，而是讓 EE2 重新成為一個現代 iPhone wearable。圖：MAKOTO LAB。</figcaption>
</figure>

現在的 Makoto Glass 可以直接和 iPhone 透過 Bluetooth 連線，在 Glass 上顯示 iPhone 通知、通知紀錄、來電，以及 Now Playing 和媒體控制。

這些核心功能不需要 root，也不需要 jailbreak。

甚至在 ANCS 與 AMS 這一層，並不需要我另外開發的 iPhone App。Glass 可以直接和 iPhone 使用 Apple 原生的 Bluetooth 服務。

後來我才逐步把其他東西補上去：Launcher、Camera、照片、Tilt Wake、自動亮度、System Status、Bluetooth reconnect，以及我正在開發中的 iPhone companion app —— **Makoto Link**。

Makoto Link 未來會負責 GPS / Location Bridge、Remote、Find Glass，以及更多需要 iPhone 主動傳送資料的功能。

但這些其實都是後面的事情。

最初真正讓我想做這個專案的問題只有一個：

> **如果 Glass 今天還活著，它至少應該能自然地和手機一起工作。**

## Makoto Glass 現在真的長什麼樣子

下面不是 mockup，而是我目前在 **Google Glass Enterprise Edition 2 / Android 8.1** 上實際跑 Makoto Glass 的畫面。

<figure class="article-figure app-ui-figure">
  <div class="app-ui-grid">
    <img src="/assets/blog/glass-ui-1.png" alt="Makoto Glass Home：時間與電量" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-2.png" alt="Makoto Glass Now Playing：歌曲資訊與播放控制" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-3.png" alt="Makoto Glass ANCS 通知紀錄" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-4.png" alt="Makoto Link：iPhone 連線狀態" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-5.png" alt="Makoto Glass About：Version 1.0" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-6.png" alt="Makoto Glass System Status：電池、iPhone、Wi-Fi 與儲存空間" width="640" height="360" loading="lazy">
  </div>
  <figcaption>Makoto Glass 實機畫面：Home、AMS Now Playing、ANCS 通知紀錄、Makoto Link 連線狀態、About 與 System Status。© MAKOTO LAB。</figcaption>
</figure>

目前 Public Beta 的核心功能包括：

- 自製 Glass Launcher
- Apple Notification Center Service（ANCS）
- iPhone 通知顯示與通知紀錄
- 支援的通知操作與來電處理
- Apple Media Service（AMS）
- Now Playing 與媒體控制
- Camera / Photo Viewer
- Application Launcher
- Tilt Wake
- 自動亮度
- System Status
- Bluetooth reconnect 與 recovery

目前 EE2 是唯一完整測試過的 Glass 型號；更早期的 Enterprise Edition 1 與 Explorer Edition 是否相容，仍需要更多測試。

[Makoto Glass — Public Beta / GitHub ↗](https://github.com/lancer1234/MakotoGlass-Beta)

## 回頭看，Google Glass 到底錯在哪裡？

現在再看 Glass，我很難說 Google 當年的技術方向是錯的。

相反地，它提出的很多概念後來都成為主流。

手腕上的通知變成了智慧手錶。

耳邊的語音助理進入了無線耳機。

第一人稱相機重新出現在智慧眼鏡。

AI 開始成為穿戴裝置最重要的介面之一。

甚至「不要一直拿手機出來，而是讓電腦在需要時出現在視野或耳邊」這個核心想法，也正在重新成為科技公司追逐的方向。

Google Glass 真正的問題，也許不是它不知道未來在哪裡。

而是它在 2012 年就到了那個未來。

當時的電池還不夠好，SoC 還不夠省電，AI 還不夠聰明，使用者還沒習慣隨身攝影機，整個社會也還沒有建立起智慧穿戴設備應該遵守的禮儀。

所以市場最後拒絕的，也許不是「智慧眼鏡」本身。

而是 **2012 年版本的智慧眼鏡**。

這也是我現在還會對 EE2 感興趣的原因。

它不是一台功能最強的 wearable。

甚至從很多規格來看，它已經非常老了。

但戴上它之後，仍然會讓人感覺到一件很奇妙的事情：

**這個產品的未來感，並沒有真的消失。**

只是整個世界花了比 Google 預期更久的時間，才慢慢追上它。

---

### 資料來源

- [Google — Project Glass demo: Hangouts IN Air (2012)](https://blog.google/alphabet/project-glass-demo-hangouts-in-air/)
- [Google — Glass Enterprise Edition 2: faster and more helpful (2019)](https://blog.google/products-and-platforms/devices/glass-enterprise-edition-2/)
- [Google Support — Glass Enterprise Edition 2 specifications](https://support.google.com/glass-enterprise/customer/answer/9220200?hl=en)
- [Google Support — End of Glass Enterprise Edition sales and support](https://support.google.com/glass-enterprise/customer/answer/10012550?hl=en)
- [Google — Android XR glasses at I/O 2025](https://blog.google/products-and-platforms/platforms/android/android-xr-gemini-glasses-headsets/)
- [TechCrunch — Explorer Edition sales ended January 19, 2015](https://techcrunch.com/2015/01/19/today-is-the-last-day-to-buy-google-glass/)

</div>

<div class="lang-en" markdown="1">

> **Google Glass did not fail too early. It was born too early.**

If you rewind to 2012, Google Glass looks almost excessively optimistic: a transparent display at the edge of your vision, navigation, notifications, first-person photos and video, voice control, and information pulled from a phone and the cloud.

At the time it looked like science fiction. Today, many of those ideas have simply been redistributed across Apple Watch, wireless earbuds, camera glasses, AI wearables and the new wave of Android XR devices.

That makes the more interesting question not “Why did Glass fail?” but **how many years ahead of its environment it really was.**

<figure class="article-figure article-figure-wide">
  <img src="/assets/blog/wearable-ideas.svg" alt="Google Glass ideas distributed across smartwatches, earbuds, AI glasses and Android XR" loading="lazy">
  <figcaption>The core interaction ideas survived; they were distributed across an ecosystem. Graphic: MAKOTO LAB.</figcaption>
</figure>

## A future computer that appeared in 2012

The important thing about Glass was never simply that Google put Android on a pair of glasses. It proposed a different relationship with computing: information appears briefly when needed, then gets out of the way.

That idea — glanceable computing — still feels current. But almost everything around it was immature in 2012: batteries, thermal efficiency, mobile connectivity, voice interfaces, cloud services and social expectations around a camera worn on someone's face.

<figure class="article-figure">
  <img src="https://upload.wikimedia.org/wikipedia/commons/8/8e/Google_Glass_Explorer_Edition.jpg" alt="Google Glass Explorer Edition" loading="lazy">
  <figcaption>Google Glass Explorer Edition. Photo: Ted Eytan, Wikimedia Commons, CC BY-SA 2.0. <a href="https://commons.wikimedia.org/wiki/File:Google_Glass_Explorer_Edition.jpg" target="_blank" rel="noreferrer">Source ↗</a></figcaption>
</figure>

Consumer sales ended in 2015, but Glass did not immediately disappear. Google moved it into enterprise work, where hands-free information made more immediate sense.

## It disappeared into factories instead

For technicians, warehouse workers, clinicians and field teams, a small display that can show instructions without occupying the hands has an obvious purpose. Google repositioned Glass as an assisted-reality wearable and in 2019 introduced **Glass Enterprise Edition 2**.

EE2 uses Qualcomm's XR1 platform, 3GB of LPDDR4 memory, 32GB of storage and Android 8.1 AOSP. It includes Wi-Fi, Bluetooth 5.0, an 8MP camera, touchpad, motion sensors, USB-C and a 640 × 360 transparent display.

Under the unusual form factor, it is still an Android computer that can run APKs.

<figure class="article-figure article-figure-wide">
  <img src="/assets/blog/google-glass-timeline.svg" alt="Google Glass timeline from Project Glass to Android XR" loading="lazy">
  <figcaption>From Project Glass to EE2, official retirement, and Google's return to smart glasses with Android XR. Graphic: MAKOTO LAB.</figcaption>
</figure>

## 2023: the ecosystem left before the hardware did

Google stopped selling Glass Enterprise Edition on March 15, 2023 and ended official support on September 15.

The hardware did not suddenly stop working. What disappeared was the ecosystem that told users what the device was supposed to be.

That is exactly the point where discontinued hardware becomes interesting to me: once the manufacturer stops defining the future of a device, the hardware becomes open to reinterpretation.

## In 2025, I bought an EE2

I bought the Glass Enterprise Edition 2 I use today in 2025.

There was no grand plan. I have always been interested in failed futures, and Glass is unusual because the hardware does not feel purely nostalgic. EE2 is still light, the display sits outside the center of vision, and the touchpad interaction remains surprisingly natural.

What felt old was the software ecosystem — especially phone integration.

For a modern wearable, two things matter immediately: I should be able to see a notification without taking out my phone, and I should be able to see and control what is currently playing.

That became the starting point for **Makoto Glass**.

## What I wanted to restore was not just the launcher

From the outside, Makoto Glass can look like a custom Google Glass launcher. The part that matters most to me, however, is **ANCS** and **AMS**.

Apple Notification Center Service lets supported Bluetooth Low Energy accessories receive notification information from an iPhone. Apple Media Service exposes Now Playing metadata and media controls.

Those services are intended for accessories and wearables — exactly the role I wanted Glass to play again.

<figure class="article-figure article-figure-wide">
  <img src="/assets/blog/makoto-glass-bridge.svg" alt="Makoto Glass connecting directly to iPhone through ANCS and AMS" loading="lazy">
  <figcaption>The goal is not to mirror a phone screen, but to make EE2 behave like a modern iPhone wearable again. Graphic: MAKOTO LAB.</figcaption>
</figure>

The current Makoto Glass build can receive supported iPhone notifications, retain notification history, handle supported notification actions and incoming calls, show Now Playing information and control media playback.

The core ANCS and AMS features do not require root, jailbreak or a custom iPhone app. Glass talks directly to Apple's native Bluetooth services.

I later added the launcher, camera and photo viewer, Tilt Wake, automatic brightness, system status, Bluetooth reconnect/recovery, and began working on **Makoto Link**, an iPhone companion for GPS / Location Bridge, Remote, Find Glass and other features that require the phone to actively send data.

> **If Glass were still alive today, it should at least be able to work naturally with the phone in my pocket.**

## What Makoto Glass actually looks like

These are real captures from the current build running on **Google Glass Enterprise Edition 2 / Android 8.1**, not mockups.

<figure class="article-figure app-ui-figure">
  <div class="app-ui-grid">
    <img src="/assets/blog/glass-ui-1.png" alt="Makoto Glass Home showing the time and battery level" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-2.png" alt="Makoto Glass Now Playing with track information and media controls" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-3.png" alt="Makoto Glass ANCS notification history" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-4.png" alt="Makoto Link iPhone connection status" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-5.png" alt="Makoto Glass About screen showing Version 1.0" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-6.png" alt="Makoto Glass System Status showing battery, iPhone, Wi-Fi and storage" width="640" height="360" loading="lazy">
  </div>
  <figcaption>Current Makoto Glass UI: Home, AMS Now Playing, ANCS notification history, Makoto Link status, About and System Status. © MAKOTO LAB.</figcaption>
</figure>

The current Public Beta includes a custom Glass launcher, ANCS notification integration, AMS media controls, camera and photo viewing, application launching, Tilt Wake, automatic brightness, system status, and Bluetooth recovery.

[Makoto Glass — Public Beta / GitHub ↗](https://github.com/lancer1234/MakotoGlass-Beta)

## So was Google simply too early?

Looking back, it is difficult for me to say that Google's direction was wrong.

The ideas Glass introduced — glanceable information, first-person capture, voice interaction, a heads-up display and phone companionship — did not disappear. They matured elsewhere.

Notifications moved to watches. Voice moved into earbuds. First-person cameras returned in smart glasses. AI became one of the most important interfaces for wearable computing. Even the broader idea of not constantly pulling out a phone is now being pursued again by major technology companies.

Google's mistake may not have been failing to understand the future.

It may have been arriving there in 2012.

The battery technology was not ready. The processors were not efficient enough. AI was not capable enough. Society had not established etiquette around wearable cameras, and users had not yet learned what role a wearable computer should play beside a smartphone.

So perhaps the market did not reject smart glasses.

It rejected **the 2012 version of smart glasses**.

That is why I still find EE2 interesting. It is old by specification, but putting it on still produces a strange feeling: the future it was designed for never completely disappeared.

The rest of the world simply took longer than Google expected to catch up.

---

### Sources

- [Google — Project Glass demo: Hangouts IN Air (2012)](https://blog.google/alphabet/project-glass-demo-hangouts-in-air/)
- [Google — Glass Enterprise Edition 2: faster and more helpful (2019)](https://blog.google/products-and-platforms/devices/glass-enterprise-edition-2/)
- [Google Support — Glass Enterprise Edition 2 specifications](https://support.google.com/glass-enterprise/customer/answer/9220200?hl=en)
- [Google Support — End of Glass Enterprise Edition sales and support](https://support.google.com/glass-enterprise/customer/answer/10012550?hl=en)
- [Google — Android XR glasses at I/O 2025](https://blog.google/products-and-platforms/platforms/android/android-xr-gemini-glasses-headsets/)
- [TechCrunch — Explorer Edition sales ended January 19, 2015](https://techcrunch.com/2015/01/19/today-is-the-last-day-to-buy-google-glass/)

</div>

<div class="lang-ja" markdown="1">

> **Google Glass は失敗が早すぎたのではない。生まれるのが早すぎたのだ。**

十数年前に時計の針を戻してみると、Google Glass はいささか楽観的すぎる未来に見えた。

1 本のメガネの右目の前方に、小さな透明ディスプレイが浮かんでいる。視線を少し上げるだけで通知やナビゲーションが見え、写真や動画を撮り、音声で操作し、スマートフォンとネットワークを通じて情報を引き出す。

2012 年に Google が Project Glass を公開した当時、その機能はほとんど SF 映画の小道具のようだった。Google I/O のデモでは、スカイダイビングや BMX、ラペリングを仕掛け、Glass から撮影された一人称映像をリアルタイムで会場へ中継してみせた。いかにも Google らしい発表だった。まず未来を形にしてみせてから、世界の準備ができているかどうかを問いかけるやり方だ。

だが、今の目で見返すと、その方向性が本当に間違っていたとは言い切りにくい。

私たちはすでに Apple Watch で通知やナビゲーションを見ることに慣れ、AirPods を着けたまま電話に出て音声アシスタントを呼び出し、Meta Ray-Ban や AI Glasses のような「カメラとマイクを備え、周囲の状況を理解するメガネ」も少しずつ受け入れ始めている。2025 年には Google 自身も再び Android XR スマートグラスのプロトタイプを公開した。カメラ、マイク、スピーカー、スマートフォンとの連携、オプションのレンズ内ディスプレイ、そしてそこに Gemini を組み込んだインターフェースだ。

すると問いは、むしろこう変わってくる。

**Google Glass は本当に失敗だったのか。それとも、市場より 10 年早すぎただけなのか。**

<figure class="article-figure article-figure-wide">
  <img src="/assets/blog/wearable-ideas.svg" alt="Google Glass のコンセプトがスマートウォッチ、ワイヤレスイヤホン、AI グラス、Android XR へと分散していった図" loading="lazy">
  <figcaption>Glass の核となるアイデアは消えたのではなく、さまざまなウェアラブルデバイスへと分散した。図：MAKOTO LAB。</figcaption>
</figure>

## 2012 年に現れた「未来のメガネ」

Google は 2012 年に Project Glass を発表し、翌年から開発者やアーリーアダプター向けに Explorer Edition の提供を始めた。

本当に特別だったのは、メガネの中に Android を詰め込んだことそのものではない。「コンピュータ」というものに対する想像のしかただった。

Glass は、ユーザーに画面を見続けさせるための道具ではなかった。

その核心は、今日でいう **glanceable computing**（一目で済むコンピューティング）に近い。情報は必要なときだけ短く現れ、すぐに視界から引く。天気、メッセージ、ナビゲーション、撮影、ビデオ通話、検索——そのすべてが数秒で完結するインタラクションに圧縮されていた。Google はのちに Enterprise Edition の説明でも、こうした体験を glanceable assistance と呼んでいる。ちらっと目を向けて必要な情報だけを受け取り、すぐに目の前の世界へ意識を戻すという発想だ。

この考え方自体は、いまも古びていない。

問題だったのは、当時の周辺条件がほとんど追いついていなかったことだ。

バッテリー容量は限られ、プロセッサの発熱と消費電力は目立ち、モバイル回線もクラウドサービスも今ほど成熟していなかった。音声認識は実用レベルになり始めていたものの、現代の大規模言語モデルや AI アシスタントとは大きな隔たりがあった。

そして何より、社会の側が「相手の顔に常にこちらを向いたカメラが載っている」という状況をまだ受け入れられなかった。

やがて Glass は「Glasshole」という揶揄の言葉まで生み出すことになる。単なるハードウェアの課題ではなく、技術・デザイン・社会規範のすべてが、製品コンセプトに追いついていなかったのだ。

<figure class="article-figure">
  <img src="https://upload.wikimedia.org/wikipedia/commons/8/8e/Google_Glass_Explorer_Edition.jpg" alt="Google Glass Explorer Edition" loading="lazy">
  <figcaption>Google Glass Explorer Edition。撮影：Ted Eytan、Wikimedia Commons、CC BY-SA 2.0。<a href="https://commons.wikimedia.org/wiki/File:Google_Glass_Explorer_Edition.jpg" target="_blank" rel="noreferrer">出典 ↗</a></figcaption>
</figure>

2015 年 1 月、Explorer Program は終了し、初代 Glass のコンシューマー向け販売も幕を閉じた。

物語がここで終わっていれば、たしかに典型的な「Google の墓場」入り製品に見えただろう。

しかし、Glass は本当には消えていなかった。

## Google Glass は消えたのではなく、工場の中へ移った

Google はその後、Glass の軸足をコンシューマー市場からエンタープライズ市場へと移した。

この方向転換は、きわめて理にかなっていた。

一般の生活者が一日中仕事のメールを視界に映しておく必要はあまりないかもしれない。だが、機械を修理している技術者にとっては、両手がふさがった状態で手順を確認できることには明確な価値がある。倉庫でのピッキング、医療、製造、遠隔作業支援といった現場は、「一般消費者が朝から晩までかけ続ける」よりもはるかに Glass の意味を説明しやすかった。

Google はのちに Glass を **assisted reality wearable**（アシステッドリアリティ・ウェアラブル）と定義した。作業員が手を止めずにチェックリストや指示、情報を確認でき、一人称の写真や動画も記録できる道具としての位置づけである。

そして 2019 年、Google は **Glass Enterprise Edition 2（EE2）** を発表した。

最初の Explorer Edition とは、もはや別世代のハードウェアだった。

EE2 は Qualcomm Snapdragon XR1 プラットフォームを採用し、3GB の LPDDR4 メモリと 32GB の eMMC を搭載、OS は Android 8.1 AOSP。Wi-Fi、Bluetooth 5.0、8MP カメラ、タッチパッド、IMU、USB-C、そして 640 × 360 の透明ディスプレイを備えている。

この仕様が重要な意味を持つ。

つまり EE2 は、企業専用アプリしか動かない閉じた骨董品ではないということだ。本質的にはいまなお特殊な Android コンピュータであり、見慣れた Android の開発手法で APK をインストールして動かせる。

<figure class="article-figure article-figure-wide">
  <img src="/assets/blog/google-glass-timeline.svg" alt="2012 年の Project Glass から 2025 年の Android XR に至る Google Glass のタイムライン" loading="lazy">
  <figcaption>Project Glass、Enterprise Edition 2、公式サポート終了、そして Android XR へ。図：MAKOTO LAB。</figcaption>
</figure>

## 2023 年、Google はもう一度 Glass を終わらせた

2023 年 3 月 15 日、Google は Glass Enterprise Edition の販売を正式に終了し、同年 9 月 15 日をもって公式サポートも打ち切った。

2012 年のコンセプト公開から数えれば、Google Glass は 10 年以上の歳月を歩んだことになる。

だが、こうした製品が一番面白くなるのは、たいていメーカーのサポートが終わった瞬間からでもある。

ハードウェア自体が突然壊れるわけではない。

失われるのは、メーカーがそのデバイスの使い道を定義する力だけだ。

メーカーが「この端末は何に使うべきか」を指示しなくなったとき、ハードウェアはむしろ、もう一度自由に再定義できる器へと戻る。

## 2025 年、Glass EE2 を手に入れた

いま使っている Google Glass Enterprise Edition 2 を購入したのは 2025 年のことだ。

最初は、大それた計画があったわけではない。

もともとこうした「失敗した未来の製品」に惹かれるところがあり、なかでも Glass は特別だった。

10 年前のテクノロジー製品の多くは、手に取った瞬間に懐かしさしか残らない。しかし EE2 は違う。装着しても驚くほど軽く、右目の前に浮かぶ情報は下を向かずに確認でき、視界を完全に遮ることもない。右側のタッチパッドによるスワイプとタップの操作体系も、今使っても十分に直感的だ。

古さを感じさせたのはハードウェアではなく、ソフトウェアだった。

Glass 自体はきちんと動く。電源が入り、Wi-Fi や Bluetooth につながり、APK を入れられ、写真も撮れて、Android アプリが動く。

ただ、かつて前提としていたエコシステムが徐々に姿を消してしまったのだ。

特に私にとって最大の課題は **iPhone 連携** だった。

現代のウェアラブルにとって、スマートフォンの通知を自然に受け取れず、再生中の音楽も操作できないようでは、毎日身につける道具にはなりにくい。

最低限ほしい機能は、実は 2 つだけだった。

1. スマートフォンに通知が来たとき、ポケットから取り出さずに確認できること。
2. 音楽を再生しているとき、そのまま曲情報を見て操作できること。

これが、私が **Makoto Glass** を作り始めた理由だ。

## 本当に補いたかったのは、ランチャーではない

外から見ると、Makoto Glass は Google Glass 用のカスタムランチャーのように見えるかもしれない。

だが、私にとって本当に重要だったのはランチャーではない。

**ANCS と AMS** だ。

**ANCS（Apple Notification Center Service）** は、Apple が Bluetooth Low Energy アクセサリ向けに提供している通知サービスである。

これを使えば、メッセージやアプリの通知、着信、さらに通知に対するアクションまで、Glass が iPhone から直接受け取れるようになる。

一方の **AMS（Apple Media Service）** は、外部の Bluetooth デバイスから再生中の楽曲情報を取得し、再生・一時停止・前の曲・次の曲といった操作を行うための仕組みだ。

この 2 つのプロトコルはもともとウェアラブルや Bluetooth アクセサリのために設計されたものであり、まさに Glass が本来担うべき役割とぴったり重なる。

そこで私は、この 2 つを EE2 に組み込む作業を始めた。

<figure class="article-figure article-figure-wide">
  <img src="/assets/blog/makoto-glass-bridge.svg" alt="Makoto Glass が ANCS と AMS を通じて iPhone と直接接続する構成図" loading="lazy">
  <figcaption>Makoto Glass の狙いはスマホ画面をそのまま映すことではなく、EE2 を再び現代の iPhone ウェアラブルとして機能させることにある。図：MAKOTO LAB。</figcaption>
</figure>

現在の Makoto Glass は iPhone と Bluetooth で直接接続し、iPhone の通知、通知履歴、着信、そして Now Playing とメディア操作を Glass 上に表示できる。

これらの中核機能に root 化も jailbreak も必要ない。

さらに ANCS と AMS の層に限れば、自作の iPhone アプリすら不要だ。Glass が Apple 標準の Bluetooth サービスと直接やり取りする。

そのあとで、ランチャー、カメラ、写真ビューア、Tilt Wake、自動輝度調整、System Status、Bluetooth 再接続といった機能を少しずつ足し、さらに開発中の iPhone コンパニオンアプリ **Makoto Link** にも着手した。

Makoto Link は今後、GPS／ロケーションブリッジ、リモコン操作、Find Glass など、iPhone 側から能動的にデータを送る必要のある機能を担う予定だ。

ただ、それらはすべて後から広がった話である。

最初にこのプロジェクトを動かした問いは、たったひとつだった。

> **もし Glass が今も生き続けているなら、少なくともポケットの中のスマートフォンと自然に連携できるべきだ。**

## 今の Makoto Glass は実際にどう見えるのか

以下はモックアップではなく、現在 **Google Glass Enterprise Edition 2 / Android 8.1** の実機上で動かしている Makoto Glass の画面キャプチャだ。

<figure class="article-figure app-ui-figure">
  <div class="app-ui-grid">
    <img src="/assets/blog/glass-ui-1.png" alt="Makoto Glass のホーム画面：時刻とバッテリー残量" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-2.png" alt="Makoto Glass の Now Playing 画面：楽曲情報と再生コントロール" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-3.png" alt="Makoto Glass の ANCS 通知履歴画面" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-4.png" alt="Makoto Link の iPhone 接続ステータス画面" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-5.png" alt="Makoto Glass の About 画面：Version 1.0 表示" width="640" height="360" loading="lazy">
    <img src="/assets/blog/glass-ui-6.png" alt="Makoto Glass の System Status 画面：バッテリー、iPhone、Wi-Fi、ストレージ状態" width="640" height="360" loading="lazy">
  </div>
  <figcaption>Makoto Glass の実機 UI：Home、AMS Now Playing、ANCS 通知履歴、Makoto Link 接続状態、About、System Status。© MAKOTO LAB。</figcaption>
</figure>

現在の Public Beta に含まれる主な機能は次の通りだ。

- カスタム Glass ランチャー
- Apple Notification Center Service（ANCS）
- iPhone 通知の表示と通知履歴
- 対応する通知アクションおよび着信処理
- Apple Media Service（AMS）
- Now Playing 表示とメディア操作
- カメラ／写真ビューア
- アプリケーションランチャー
- Tilt Wake
- 自動輝度調整
- System Status
- Bluetooth 再接続とリカバリ

現時点で十分にテストできているのは EE2 のみで、より初期の Enterprise Edition 1 や Explorer Edition との互換性については、さらなる検証が必要だ。

[Makoto Glass — Public Beta / GitHub ↗](https://github.com/lancer1234/MakotoGlass-Beta)

## 振り返ってみると、Google Glass はどこを間違えたのか

いま改めて Glass を見ると、当時の Google の技術的な方向性が間違っていたとはとても思えない。

むしろ、そこで提示されたアイデアの多くは、のちに主流となった。

手首の通知はスマートウォッチになり、耳元の音声アシスタントはワイヤレスイヤホンに入った。一人称カメラは再びスマートグラスへ戻り、AI はウェアラブルにとって最も重要なインターフェースのひとつになりつつある。「何度もスマホを取り出すのではなく、必要な瞬間だけコンピュータが視界や耳元に現れる」という思想そのものが、いま改めてテクノロジー各社の目標になっている。

Google Glass の本当の問題は、未来がどこにあるかを見誤ったことではないのかもしれない。

2012 年の時点で、その未来へたどり着いてしまったことなのだ。

当時のバッテリーはまだ力不足で、SoC も十分に省電力ではなく、AI もまだ賢くなかった。人々は身につけるカメラに慣れておらず、社会全体もスマートウェアラブルをめぐるマナーをまだ築けていなかった。

だから市場が最終的に拒んだのは、「スマートグラス」そのものではなかったのかもしれない。

拒まれたのは、**2012 年版のスマートグラス**だった。

私が今でも EE2 に惹かれ続けるのは、そのためだ。

最強のウェアラブルではない。スペック表を見れば、もう十分に古い端末だ。

それでも頭にかけた瞬間、不思議な感覚が残る。

**この製品が抱いていた未来感は、まだ本当には消えていない。**

ただ、Google が想定していたよりもずっと長い時間をかけて、世界の側がようやく追いつき始めているだけなのだ。

---

### 出典

- [Google — Project Glass demo: Hangouts IN Air (2012)](https://blog.google/alphabet/project-glass-demo-hangouts-in-air/)
- [Google — Glass Enterprise Edition 2: faster and more helpful (2019)](https://blog.google/products-and-platforms/devices/glass-enterprise-edition-2/)
- [Google Support — Glass Enterprise Edition 2 specifications](https://support.google.com/glass-enterprise/customer/answer/9220200?hl=en)
- [Google Support — End of Glass Enterprise Edition sales and support](https://support.google.com/glass-enterprise/customer/answer/10012550?hl=en)
- [Google — Android XR glasses at I/O 2025](https://blog.google/products-and-platforms/platforms/android/android-xr-gemini-glasses-headsets/)
- [TechCrunch — Explorer Edition sales ended January 19, 2015](https://techcrunch.com/2015/01/19/today-is-the-last-day-to-buy-google-glass/)

</div>
