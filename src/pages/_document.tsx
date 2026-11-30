import { Html, Head, Main, NextScript } from 'next/document';
import type { JSX } from 'react';

// <title> と viewport の <meta> は、_document に書くと Next.js がページごとの <head> とうまく統合できないため _app に置いている
const MyDocument = (): JSX.Element => {
  return (
    <Html lang="ja">
      <Head>
        <meta name="robots" content="noindex" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="application-name" content="出欠さん" />
        <meta name="apple-mobile-web-app-title" content="出欠さん" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="theme-color" content="#ffb833" />
        <link rel="manifest" href="/manifest.json" />
        {/* 今の iOS は 180×180 を縮小して使うため、他のサイズは置かない */}
        <link rel="apple-touch-icon" sizes="180x180" href="/pwa/apple-icon-180x180.png" />
        <link rel="icon" type="image/png" sizes="192x192" href="/pwa/android-icon-192x192.png" />
        <link rel="icon" type="image/png" sizes="96x96" href="/pwa/favicon-96x96.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/pwa/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/pwa/favicon-16x16.png" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
};

export default MyDocument;
