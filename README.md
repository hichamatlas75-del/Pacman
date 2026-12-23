# PAC-PULSE — Pac-Man Arcade Moderne (PWA)

Une réinterprétation moderne, fluide et installable (**PWA**) du jeu d'arcade Pac-Man :

- **Visuels néon haut de gamme** : rendu Canvas HiDPI 60 FPS, murs lumineux doubles, particules, ondes de choc, traînée dynamique, *hit-stop* et micro *screen-shake*.
- **Moteur audio procédural Web Audio API** : compression dynamique, écho spatial stéréo, waka-waka musical pentatonique, combos d'arpèges sur les fantômes et pulsation rythmique adaptative — 100 % hors-ligne, zéro fichier audio externe.
- **Niveaux progressifs infinis** : 5 labyrinthes symétriques sans impasse aux palettes de couleurs vives (*Riviera Électrique*, *Oasis Émeraude*, *Solaire Vermillon*, *Lagon Tropique*, *Or Impérial*), vitesse et IA progressives, fruits bonus et vie supplémentaire à 10 000 points.
- **Prêt à installer en PWA** : `manifest.webmanifest`, service worker hors-ligne (`sw.js`), icônes haute définition (`192px`, `512px`, `maskable`, `apple-touch-icon`), contrôles clavier (Flèches / ZQSD / WASD) et tactiles (Swipe + D-Pad).

## Lancer en local

```bash
npx serve .
# ou
python3 -m http.server 8080
```

## Déployer facilement sur GitHub Pages

1. Ouvre **Settings → Pages** dans ce dépôt GitHub.
2. Choisis la branche `main` et le dossier `/ (root)`, puis clique sur **Save**.
3. Ouvre l'URL HTTPS générée sur ton téléphone ou PC et clique sur **Installer** pour l'ajouter comme application native !
