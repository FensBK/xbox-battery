# Xbox Battery

Plugin do [Decky Loader](https://decky.xyz) para controles Xbox ligados pelo adaptador sem fio oficial com o driver [xone](https://github.com/dlundqvist/xone).

[English](README.md)

## O que faz

- Ícone de bateria nativo da Steam no topo, um por controle
- Raio de carregamento enquanto o controle está no cabo
- "Desligar controle" da Steam funcionando
- Ao ligar um controle com um cabo USB **de dados**, ele é registrado no adaptador e conecta sem fio quando o cabo é retirado

## Instalação

1. Baixe o `xbox-battery.zip` na página de Releases.
2. Nas configurações do Decky, ative o modo desenvolvedor.
3. Desenvolvedor → Instalar Plugin a partir de um arquivo ZIP.
4. Reinicie a Steam.

Para o pareamento pelo cabo, tire e recoloque o adaptador uma vez depois de instalar.

## Vale saber

- **O plugin roda como root**, para desligar controles, ler o endereço do adaptador e enviar o comando de pareamento.
- Testado em uma única configuração: Bazzite (deck, NVIDIA), controles Xbox Series e adaptador oficial.
- Depende de partes internas da Steam, então uma atualização pode quebrá-lo.
- Com vários controles, os níveis de bateria podem aparecer trocados.
- Depois de ligar o controle no cabo de dados, é preciso parear de novo com o console, se você usava em um.

Sem vínculo com a Microsoft ou a Valve.
