# Verwarmingsstatus

Een Nederlandstalige ReToon-tegel voor de status van de ruimteverwarming, warm tapwater en warmtevraag. De tegel is geschikt voor het dimscherm en vereist ReToon 1.86 of hoger (app-API 14).

## Installatie

Installeer **Verwarmingsstatus** via **Apps** in de ReToon-webinterface. Voeg een kaart van het type **App** toe aan het dimscherm of een gewone dashboardpagina en kies **Verwarmingsstatus**.

## Kaartinstellingen

De standaardachtergrond, tekst en icoonkleuren volgen het dag- en nachtthema van ReToon.

- **Zwarte achtergrond** geeft de hele tegel een zwarte achtergrond zonder kaartrand, met lichte standaardkleuren in beide thema's.
- **Alleen icoon** centreert het icoon en verbergt het statuslabel. De tegel kiest uit 26, 32, 48, 96 en 144 px op basis van de beschikbare breedte en hoogte.
- Onder **Icoonkleuren** kun je voor elk van de vijf statussen een kleur kiezen die in beide thema's geldt. Met **Standaard** gebruikt de tegel de standaardkleur voor de huidige weergave.

## Status en gegevensbronnen

De tegel toont de eerste toepasselijke regel in deze tabel.

| Status | Lokale bron |
| --- | --- |
| Verwarmt | `toon.heating_active` meldt actieve ruimteverwarming. |
| Tapwater actief | `toon.hot_water_active` meldt actief warm tapwater. |
| Warmtevraag | `toon.heat_request` meldt dat Toon warmte vraagt. |
| Verwarming in rust | `toon.heating_active` meldt inactieve ruimteverwarming, of `toon.heat_request` meldt expliciet dat er geen warmtevraag is. |
| Status onbekend | De beschikbare waarden leveren geen van de bovenstaande statussen op. |

Bij een aan/uit-ketel kan terugmelding over ruimteverwarming en tapwater ontbreken. De tegel baseert **Warmtevraag** en **Verwarming in rust** dan op de vraag van Toon. Dat geeft aan of Toon om warmte vraagt. De app volgt uitsluitend lokale Toon-entiteiten en werkt zonder Home Assistant. Hij ververst bij statuswijzigingen.
