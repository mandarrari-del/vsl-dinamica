# Vozes ElevenLabs que funcionaram (modelo eleven_v4, language_code pt)

| Voz | voice_id | Uso |
|---|---|---|
| Bianca | 9LwXyqQB0mUwtLRsS227 | feminina, suave, acolhedora (lei da atração, espiritualidade, bem-estar) |
| Talis | E9a8LlXPNWtyvvSoZzrb | masculina, descontraída |
| Leonardo | 4XmhZ74tBbUVCXIYNMMo | masculina madura, calma (saúde 50+, Tai Chi) |

Ajustes no gerar-voz.py: stability 0.38, similarity 0.8, style 0.35, speaker boost; depois ffmpeg tira silêncio das pontas, acelera 1.08× (`RAPIDEZ`) e normaliza a -16 LUFS. Os tempos das palavras já saem divididos pela mesma rapidez.

Voz robótica = cena sem áudio gerado (caiu na voz do navegador). Para escolher outra voz, liste as vozes da conta (API `/v1/voices` ou `creative_list_voices`) e teste só a abertura (`python3 gerar-voz.py abertura`) antes de gerar tudo.
Custo de referência: 6 cenas + 30 nomes ≈ 900 caracteres.
