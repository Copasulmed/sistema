# Sistema da clínica: agenda, pacientes e laudos

Sistema separado do laudoflow, feito para uma clínica com **várias especialidades**:

- **Agenda**: visão de dia (uma coluna por médico) e de semana. Para agendar, clique num horário livre. Dá para cadastrar um paciente na hora, só com nome e WhatsApp. O sistema avisa quando há choque de horário.
- **Pacientes**: ficha com dados pessoais, contato, endereço e convênio. Também tem:
  - **resumo clínico**: alergias (em destaque), medicamentos, comorbidades e cirurgias;
  - **anamnese** em texto livre, com data e autor;
  - **histórico** com agendamentos, anamneses e laudos.
- **Laudo por frases**: Doppler venoso de MMII, com o banco "MODELO LAUDAR". Imprime/gera PDF ou baixa em **Word (.docx)**. Aparece só para os médicos que têm esse modelo habilitado.
- **Frases do laudo editáveis**: cada médico pode criar, renomear, reordenar e excluir seções e frases (com continuações e escolhas entre parênteses), definir a frase que já vem marcada e a do "Exame normal", e voltar ao modelo original. Laudos já salvos não mudam.
- **Receituário**: receita simples ou de controle especial (2 vias), com cabeçalho e rodapé da clínica. Dá para repetir uma receita anterior.
- **CEP**: ao digitar o CEP na ficha, o endereço é preenchido pelos Correios (ViaCEP).
- **Imagens na anamnese**: guardadas num bucket privado do Supabase; só médicos da clínica abrem.
- **Fotos pelo celular (QR code)**: na ficha, a foto do paciente (clique no círculo da foto) e as imagens da anamnese (botão "Pelo celular") abrem um QR code próprio. O celular envia as fotos sem login; o link vale 15 minutos, só para aquele paciente e aquele destino, e só permite enviar.
- **Módulo de cirurgia plástica** (só para médicos marcados com "Módulo de cirurgia plástica" em Configurações > Equipe):
  - ficha estruturada com perguntas específicas (antecedentes, trombose, GLP-1, tabagismo com carga tabágica, IMC, PHQ-4, exame por região), barra do que falta preencher e texto gerado para o prontuário;
  - desenhos sobre contornos do corpo (face, perfil, pálpebras, tórax e mamas, abdome, corpo inteiro), com mouse, caneta ou dedo;
  - fotos por região e momento (pré, pós, retorno), do computador ou pelo celular (QR code), e exames com resultado e foto/PDF;
  - termos de consentimento: modelos editáveis pela clínica (começam com o texto do Serviço de Cirurgia Plástica do HUPE) e o termo de cada paciente, com entregue/assinado e o termo assinado anexado;
  - assinatura eletrônica do termo pelo celular do paciente (link/QR ou WhatsApp, 72 h): confere CPF ou nascimento, selfie, localização, assinatura com o dedo, IP, aparelho e hash SHA-256 do texto; o impresso sai com a assinatura e um comprovante.
- **Equipe**: médicos e secretárias, cada um com seu login.

| Quem | Vê |
|---|---|
| Secretária | Agenda e cadastro dos pacientes. **Não** vê anamnese, resumo clínico, receitas nem laudos. |
| Médico(a) | Tudo da clínica. Só altera as anamneses, receitas e laudos que escreveu. |
| Administrador | Também cadastra a equipe e configura a clínica e a impressão. |

Essas regras valem **no banco** (RLS do `schema.sql`), não só na tela.

## Arquivos

| Arquivo | O que tem |
|---|---|
| `js/frases.js` | Modelo **original** de frases (o médico personaliza o dele pela tela "Frases do laudo"). |
| `js/agenda.js` | Agenda. |
| `js/app.js` | Login, papéis, ficha do paciente, laudos salvos, configurações e equipe. |
| `js/laudo.js` | Tela de laudo por frases. |
| `js/impressao.js` | Folha A4 impressa (laudo e receita). |
| `js/word.js` | Laudo em Word (.docx). |
| `js/receita.js` | Receituário. |
| `js/editor-frases.js` | Editor das frases do laudo (modelo de cada médico). |
| `js/inicio.js` | Tela "Hoje". |
| `js/comandos.js` | Busca global (Ctrl+K), atalhos e tema claro/escuro. |
| `foto.html` + `js/foto-celular.js` | Página aberta no celular pelo QR code. |
| `js/celular.js` | Janela do QR code na ficha (recebe as fotos). |
| `js/plastica.js` | Módulo de cirurgia plástica (ficha, fotos e exames, termos) e modelos de termos. |
| `js/desenho.js` | Editor de desenho sobre contornos do corpo. |
| `js/termos-base.js` | Texto-base dos termos (HUPE), carregado uma vez como modelo editável. |
| `assinar.html` + `js/assinar.js` | Página do paciente para assinar o termo eletronicamente. |
| `js/db.js` | Acesso aos dados (Supabase ou modo demonstração). |
| `schema.sql` | Tabelas e regras de acesso. |
| `sql/02_imagens_e_receitas.sql` | Imagens da anamnese e receitas. |
| `sql/03_modelos_laudo.sql` | Frases do laudo editáveis por médico. |
| `sql/04_fotos_celular.sql` | Foto do paciente e envio de fotos pelo celular. |
| `sql/05_cirurgia_plastica.sql` | Módulo de cirurgia plástica (fichas, mídias, termos). |
| `sql/06_assinatura_termos.sql` | Assinatura eletrônica dos termos. |
| `sql/primeiro_acesso.sql` | Cria a clínica e o administrador. |

## Rodar localmente

```
npx serve -l 4322 .
```

- http://localhost:4322: usa o banco de verdade e pede login.
- http://localhost:4322/?demo=1: **modo demonstração**, com uma clínica de exemplo e os dados só no navegador.

## Instalar num projeto Supabase

1. No **SQL Editor**, rode `schema.sql`, depois `sql/02_imagens_e_receitas.sql`, `sql/03_modelos_laudo.sql`, `sql/04_fotos_celular.sql`, `sql/05_cirurgia_plastica.sql` e `sql/06_assinatura_termos.sql`.
2. Troque os valores marcados em `sql/primeiro_acesso.sql` e rode o arquivo.
3. Em **Authentication > Users > Add user**, crie o login do administrador com o **mesmo e-mail**.
4. Em **Authentication > Sign In / Providers**, deixe **"Allow new users to sign up"** desligado.
5. Coloque a Project URL e a chave pública em `js/config.js`.

Para incluir mais gente na equipe:
- o administrador cadastra a pessoa em **Configurações > Equipe**;
- você cria o login dela no Supabase com o mesmo e-mail;
- no primeiro acesso, o sistema liga os dois.
