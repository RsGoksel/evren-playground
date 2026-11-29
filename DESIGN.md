# Tasarım notları

## Yön

Kullanıcının istediği görünüm **Notion paleti ve Google AI Studio yerleşimi**. İlk deneme olan İznik çinisi paleti (koyu lacivert zemin, kobalt, turkuaz, mercan) "çok mavi" bulunup reddedildi. Doymuş, renkli zeminlere geri dönme.

## Belirteçler

| Rol | Açık | Koyu |
|---|---|---|
| Zemin | `#FFFFFF` | `#191919` |
| Kenar çubuğu | `#F7F7F5` | `#202020` |
| Metin | `#37352F` | `#D4D4D4` |
| İkincil / soluk metin | `#787774` / `#9B9A97` | `#9B9B9B` / `#7D7D7D` |
| Çizgi | `#E9E9E7` | `#2F2F2F` |
| Dolgu (baloncuk, kart) | `#F1F1EF`, `#F7F6F3` | `#2A2A2A`, `#232323` |
| Vurgu (yalnız ana eylem, seçili kaydırıcı, odak) | `#2383E2` | `#2383E2` |
| Hata, sınır | `#E03E3E` | `#FF7369` |

- **Yazı:** Notion gibi sistem fontu. Kod için JetBrains Mono.
- **Köşeler:** Alanlarda 6px, kart ve düşünme bloklarında 10px. Kullanıcı baloncuğu 18px, yazma kutusu 22px.

## Yerleşim

```
┌ üst çubuk: işaret · ad · kota göstergeleri · tema · anahtar ───────────────┐
├ kenar çubuğu ┬ sohbet başlığı ······················· bağlam ölçeri ┬ ayarlar ┤
│ + Yeni sohbet│                                           [gri baloncuk] │ Model   │
│ Sohbetler    │ ✦ glm-5.3                                                │ Sistem  │
│  …           │ ▸ Düşünme 901 token                                      │ Sıcaklık│
│              │ yanıt metni                                              │ Çıktı   │
│              │ istatistikler                                            │ Düşünme │
│              │ ( Mesajınızı yazın                        [Gönder] )     │ JSON    │
│              │                                                          │ Gelişmiş▾│
└──────────────┴──────────────────────────────────────────────────────────┴─────────┘
```

## İlkeler

- **Renk az:** Vurgu rengi ekranda yalnızca birkaç noktada görünür.
- **Gösterilen her sayı gerçektir:** API'den ya da `usage` alanından gelir. Tahmin olan sayılar "≈" ile işaretlenir.
- **Desteklenmeyen ayarlar gizlenmez:** Devre dışı görünür ve nedeni yazılır.
- **Hareket yalnızca kullanıcı eylemine yanıt olarak ya da gerçek veriyle:** düşünme bloğunu açma, açma/kapama anahtarı, çekmece; akış sırasında uzayan karşılaştırma şeridi ve kayıttaki mikrofon seviyesi. Süs animasyonu yok. `prefers-reduced-motion` desteklenir.
- **Modeller renkle değil adla ayrılır:** Karşılaştırmada her modele renk verilmez; satır ve sütun başlıkları modeli söyler. En iyi değer kalın yazı ve küçük bir noktayla işaretlenir, ekran okuyucuya "(en iyi)" diye okunur.

## Grafik belirteçleri (1.2)

| Rol | Açık | Koyu |
|---|---|---|
| Bekleme: şerit, dalga formunun kalan kısmı | `#91908B` | `#6E6D6A` |
| Yazma: şerit, dalga formunun çalınan kısmı | `#37352F` | `#D4D4D4` |

İki adımlı, tek tonlu nötr rampa. Dataviz doğrulayıcısından `--ordinal` ile geçti. Açık uç zemine karşı 3,2:1 (açık tema) ve 3,4:1 (koyu tema). Mavi grafikte kullanılmaz; yalnız OCR'de seçili bloğun kutusunda (seçim) görünür.

## Modelleri karşılaştır

```
┌ başlık: Modelleri karşılaştır ·································· [0 CR] [+ Model ekle] ┐
│ (gönderilen istem, gri baloncuk)                                                    │
│ ▬ İlk tokene kadar bekleme  ▬ Yazma  • En iyi değer                                 │
│ Model            0 ───── 20 sn ───── 40 sn    İlk token   Hız        Süre   Çıktı …  │
│ glm-5.3          ░░▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓             2 sn      18 t/sn    139 sn  2.455   │
│ deepseek-v4.1    ░░░░░░▓▓▓▓▓                   • 13 sn   • 56 t/sn  • 32 sn    275   │
├──────────────────────┬──────────────────────┬────────────────────────────────────────┤
│ [glm-5.3 ▾]        × │ [deepseek ▾]       × │ [gemma ▾]                            × │
│ ▸ Düşünme            │ ▸ Düşünme            │ yanıt                                  │
│ yanıt (Markdown)     │ yanıt                │                                        │
│ Kopyala  Sohbete akt.│ …                    │                                        │
├──────────────────────┴──────────────────────┴────────────────────────────────────────┤
│ ( Bütün modellere gidecek istemi yazın                           [Hepsine gönder] )  │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

- Yarış tablosu hem grafik hem tablodur: çubuk ortak zaman ekseninde bekleme ve yazmayı gösterir, değerler yanındaki sütunlarda yazar. Böylece hiçbir değer yalnız ipucuna kalmaz.
- Sıraya alınan istek (aynı modelde ikiden fazla sütun) şeridini geç başlatır; boşluk gerçek bekleme süresidir.
- Dar tabloda Hız, Çıktı ve Maliyet sütunları gizlenir (container query); değerler yanıt sütunlarında kalır.
- Sağ panel "Ortak ayarlar" olur ve bütün sütunlara uygulanır. Denetimler, seçili modellerin yeteneklerinin birleşimine göre açılır; desteklemeyen modele ayar gönderilmez.

## OCR ve ses

```
┌ [Görselden metin] [Seslendirme] [Yazıya dökme] ─────────────────────┬ Çalıştırma ayarları ┐
│ Belge                            │ Metin             [Metin|Bloklar] │ Model               │
│ ┌ görsel, bloklar kutu ────────┐ │ dots-ocr, 4,3 sn, 4 blok          │ Düzen blokları  (●) │
│ │  ▭ Başlık                    │ │ Başlık   Haftalık GPU planı       │                     │
│ │  ▭ Tablo  ← üzerine gelinen  │ │ Tablo    | Gün | Platform | … |   │                     │
│ └──────────────────────────────┘ │ Metni kopyala  Markdown olarak indir                    │
│ [Metni çıkar]                    │                                   │                     │
└──────────────────────────────────┴───────────────────────────────────┴─────────────────────┘
```

- AI Studio'nun konuşma sayfasındaki gibi: girdi ve çıktı ortada, model ve araç ayarları sağda.
- Seslendirmede her üretim bir "okuma" olarak listelenir; ses ya da hız değiştirilip okumalar yan yana dinlenir.
- Dalga formu bir kaydırıcıdır (ok tuşları, Shift ile 5 sn). Aynı anda tek ses çalar.
