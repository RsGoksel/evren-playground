# EVREN Playground

EVREN LLM API için bilgisayarınızda çalışan, Google AI Studio benzeri bir sohbet ve deneme arayüzü. Kendi EVREN anahtarınızı girersiniz, modeli seçersiniz ve isteğin bütün ayarlarını tek ekranda görürsünüz.

> Resmi olmayan, açık kaynaklı bir topluluk aracıdır. EVREN ile bağlantısı yoktur.

## Sürüm 1.0 özellikleri

- **Bütün EVREN sohbet modelleri:** Liste ve yetenekler canlı olarak `/v1/models` adresinden gelir. Her modelin bağlam penceresi, en büyük çıktısı, görsel desteği, düşünme ve efor seviyeleri ile fiyatı görünür.
- **Parametre paneli:**
  - sıcaklık, top-p, top-k, varlık ve sıklık cezası
  - çıktı sınırı, seed, durdurma dizileri, JSON çıktı
  - düşünme modu (varsayılan / açık / kapalı) ve efor
- **Yalnızca desteklenen parametreler gönderilir.** Modelin desteklemediği bir ayar devre dışı görünür ve istekte gönderilmez. Örneğin `qwen3-vl-30b`'ye `thinking` gönderilmez; gönderilseydi 400 hatası dönerdi.
- **Bağlam ölçeri:**
  - Sistem talimatı, geçmiş, yazılan taslak ve yanıt bütçesinin modelin penceresinde ne kadar yer tuttuğunu gösterir.
  - Geçmiş, son yanıtın `usage` değerinden kesin olarak hesaplanır.
- **Akışlı yanıt:**
  - Düşünme metni ayrı ve katlanabilir bir blokta görünür.
  - Her yanıtın altında girdi, çıktı ve düşünme token sayıları, ilk token süresi, hız ve isteği gerçekten işleyen model yazar.
- **Canlı kota:** Günlük token, 5 dakikalık pencere, kredi bakiyesi ve eşzamanlı istek sınırı üst çubukta görünür. Kaynakları `/v1/quota` adresi ve yanıt başlıklarıdır.
- **Kullanım şartları akışı:** Şartları kabul etmemiş bir hesap için metin uygulama içinde gösterilir ve kabul edilebilir. Kabul edilmezse EVREN `403 terms_not_accepted` döndürür.
- **Kodu al:** Geçerli istek curl, Python (`openai` SDK) veya JavaScript koduna çevrilir. Anahtar koda yazılmaz.
- **Görsel girdi:** Görsel destekleyen modellere görsel eklenebilir ya da yapıştırılabilir.
- **Kayıt:** Sohbetler ve ayarlar yalnızca bu tarayıcıda saklanır.
- **Tema:** Açık ve koyu tema; Notion paleti.

## Çalıştırma

Gereken: [Node.js](https://nodejs.org/) 20 veya üzeri ve bir EVREN API anahtarı ([evren.ssyz.org.tr/api-keys](https://evren.ssyz.org.tr/api-keys), sınıf: "LLM Çıkarım").

```bash
git clone https://github.com/RsGoksel/evren-playground.git
cd evren-playground
npm install
npm run build
npm start          # http://localhost:5173
```

Geliştirme modu için `npm run dev` kullanın. Testler için `npm test`.

Port doluysa: `PORT=5174 npm start`

## Neden yerel sunucu?

EVREN API tarayıcı isteklerine (CORS) yalnızca birkaç kaynaktan izin veriyor. Bu yüzden GitHub Pages gibi bir adreste duran bir sayfa API'yi doğrudan çağıramaz.

`server.mjs` iki iş yapar:
- derlenmiş arayüzü sunar
- `/evren/v1/*` isteklerini `https://evren-llmapi.ssyz.org.tr/v1/*` adresine iletir

Geliştirme modunda aynı işi Vite yapar.

## Güvenlik

- **Anahtar:** Yalnızca bu tarayıcıda saklanır ("hatırla" seçilmezse sadece o sekmede). İstek başlığında yerel sunucuya, oradan da yalnızca EVREN'e gider. Hiçbir dosyaya ya da loga yazılmaz.
- **Ağ:** Yerel sunucu yalnızca `127.0.0.1` üzerinde dinler. Yabancı `Host` başlıklarını reddeder; bu, DNS yeniden bağlama (DNS rebinding) saldırılarına karşı korur.
- **İçerik güvenlik politikası:** Sayfaya sıkı bir CSP uygulanır; sayfa yalnızca kendi kaynağına bağlanabilir.
- **Model çıktısı:** Markdown olarak gösterilir. Ham HTML çalıştırılmaz, dış görseller yüklenmez.
- **Şifre yöneticileri:** Anahtar alanı bir şifre alanı değildir; tarayıcı şifre yöneticileri anahtarı kaydetmeyi önermez.

## EVREN'e özgü notlar

28.11.2026'da yapılan ölçümlere dayanır:

- **Düşünmeyi kapatmak:** `"thinking": false` gönderin. `{"type": "disabled"}` biçimi GLM ve DeepSeek'te etkisizdir, Qwen'de 400 hatası verir.
- **Efor değerleri:**
  - `glm-5.3` ve `deepseek-v4.1-flash`: `none`, `low`, `high`, `xhigh`, `max`. `medium` değeri `high`, `minimal` değeri `low` olarak uygulanır.
  - `qwen3.8-flash-next`: yalnızca `none`, `low`, `medium`, `xhigh`.
  - Bilinmeyen modellerde geçerli değerler, 400 hata mesajından otomatik öğrenilir.
- **`max_tokens`:** Düşünme ve yanıt aynı bütçeyi paylaşır. Düşünen modellerde en az 2048 önerilir.
- **Ücretsiz dönem:** Modeller 1 Aralık 2026'ya kadar ücretsiz görünüyor (`pricing.free_until`).

## Yol haritası

- [ ] Responses API ile sunucu tarafı geçmiş (`previous_response_id`)
- [ ] Modelleri yan yana karşılaştırma
- [ ] Tam token sayımı (`POST /v1/responses/input_tokens`)
- [ ] OCR, embedding ve ses modelleri için ayrı ekranlar
- [ ] Kod renklendirmesini bölerek paket boyutunu küçültme
- [ ] Barındırılan sürüm için EVREN'den CORS izni istemek

## Lisans

MIT
