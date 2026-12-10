@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo.
echo  === Aparta: subir cambios a GitHub y desplegar en Render ===
echo.

rem 1) Instalar Git si no existe
where git >nul 2>nul
if errorlevel 1 (
  echo Git no esta instalado. Instalando con winget...
  winget install --id Git.Git -e --source winget --accept-source-agreements --accept-package-agreements
  echo.
  echo Listo. CIERRA esta ventana, abre una nueva y vuelve a correr subir.bat
  pause
  exit /b
)

rem 2) Primera vez: conectar esta carpeta con el repositorio de GitHub
if not exist ".git" (
  echo Conectando la carpeta con github.com/carlosbustamante-ti/aparta ...
  git init -b main
  git remote add origin https://github.com/carlosbustamante-ti/aparta.git
  git fetch origin main
  git reset --mixed origin/main
)

rem 3) Identidad para los commits (solo en este repo)
git config user.name >nul 2>nul || git config user.name "Carlos Bustamante"
git config user.email >nul 2>nul || git config user.email "carlosbustamante-ti@users.noreply.github.com"

rem 4) Commit y push
set "MSG=%~1"
if "%MSG%"=="" set "MSG=Actualizacion de Aparta"
git add -A
git commit -m "%MSG%"
if errorlevel 1 echo (No habia cambios nuevos que guardar)
echo.
echo Subiendo a GitHub... (la primera vez se abre el navegador para iniciar sesion)
git push -u origin main
if errorlevel 1 (
  echo.
  echo ERROR: no se pudo subir a GitHub. Revisa el mensaje de arriba.
  pause
  exit /b 1
)

rem 5) Desplegar en Render (si existe el archivo .render-hook con la URL del Deploy Hook)
if exist ".render-hook" (
  for /f "usebackq delims=" %%u in (".render-hook") do curl -s -X POST "%%u" >nul
  echo Render: despliegue iniciado. Estara listo en 1 o 2 minutos.
) else (
  echo Aviso: no encontre .render-hook. Despliega a mano en Render: Manual Deploy - Deploy latest commit.
)
echo.
echo  === Listo ===
pause
