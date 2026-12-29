# Limite de l import des radars

- Fichier : supabase/functions/import-official-radars/index.ts
- Au plus un import par 24 h ; sinon reponse success avec skipped.
- Teste avec des simulations, pas sur Supabase. Fonction a deployer apres fusion.
