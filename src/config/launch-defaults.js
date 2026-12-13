export const launchDefaults={
  platform:['android','web-pwa'],
  androidPackageId:'com.warstudiobd.lol',
  primaryMarket:'BD',
  agoraAppId:'b0fd6714d0d84818afb0ea6b991bb228',
  defaultLocale:'en',
  locales:['en','bn-BD','hi-IN','ur-PK','fil-PH','fa-AF','ps-AF','ar'],
  voiceProvider:'agora',
  payments:{mode:'test',android:'google-play-billing',web:'paywise-pending-merchant-verification',cashWithdrawals:false},
  // USD reference rate: 8,000 coins per $1.00. Play Console provides localized customer prices.
  coinRate:{coins:8000,usd:1},
  coinPacks:[
    {productId:'lol_coins_8000',coins:8000,usdBasePrice:'1.00',displayPriceSource:'play-console-localized-price'},
    {productId:'lol_coins_40000',coins:40000,usdBasePrice:'5.00',displayPriceSource:'play-console-localized-price'},
    {productId:'lol_coins_80000',coins:80000,usdBasePrice:'10.00',displayPriceSource:'play-console-localized-price'},
    {productId:'lol_coins_200000',coins:200000,usdBasePrice:'25.00',displayPriceSource:'play-console-localized-price'},
    {productId:'lol_coins_400000',coins:400000,usdBasePrice:'50.00',displayPriceSource:'play-console-localized-price'},
  ],
};
