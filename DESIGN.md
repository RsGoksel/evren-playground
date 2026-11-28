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
- **Hareket yalnızca kullanıcı eylemine yanıt olarak:** düşünme bloğunu açma, açma/kapama anahtarı, çekmece. `prefers-reduced-motion` desteklenir.
