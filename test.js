/**
 * Test speciale per forzare Java 25 invece di Java 21 esistente
 * Questo script dimostra come ignorare Java esistente e scaricare Java 25
 */

const NodeJavaRunner = require('./index.js');
const path = require('path');
const {runJar} = require("./index");

async function test() {
    console.log('🚀 Test Speciale Java 25 - Versione Forzata\n');
    console.log('🔥 Questo test forza il download di Java 25 anche se Java 21 è disponibile');
    console.log('📋 Dimostrerà la flessibilità del package nel gestire versioni specifiche\n');

    try {
        // Crea istanza del runner con Java 25 forzato usando il pattern corretto
        const runner = new NodeJavaRunner({
            debug: true
        });
        let versions = await runner.getAvailableJavaVersions();
        console.log('📋 Available Java versions:', versions);

        await runner.init({
            jreMajor: 25,  // Forza Java 25 invece del default 17
            workdir: path.join(__dirname, 'runtime')
        });

        // Percorso del JAR di test
        const jarPath = path.join(__dirname, 'test', 'helloworld-1.0.0-SNAPSHOT.jar');

        console.log(`📋 Test del JAR: ${jarPath}`);
        console.log(`⚙️ Configurazione: Java 25 forzato, debug enabled\n`);

        // 1. Verifica che il JAR sia valido
        console.log('1️⃣ Validazione JAR...');
        const isValid = await runner.validateJar(jarPath);
        console.log(`✅ JAR valido: ${isValid}\n`);

        // 2. Controllo Java esistente vs forzato
        console.log('2️⃣ Confronto versioni Java...');

        // Crea un runner normale per vedere Java esistente usando il pattern corretto
        const normalRunner = new NodeJavaRunner({debug: false});
        await normalRunner.init({
            minimumVersion: 17
        });
        let existingJava = null;

        try {
            existingJava = await normalRunner.checkJavaVersion();
            console.log(`🔍 Java esistente rilevato: ${existingJava.version}`);
            console.log(`   Percorso: ${existingJava.path}`);
        } catch (error) {
            console.log(`🔍 Nessun Java esistente trovato: ${error.message}`);
        }

        // Mostra Java che verrà usato (forzato a 25)
        console.log(`🚀 Java forzato richiesto: Versione 25`);
        console.log(`📁 Directory lavoro: ${runner.workdir}\n`);

        // 3. Esegui il JAR con Java 25 (scaricherà automaticamente)
        console.log('3️⃣ Esecuzione JAR con Java 25...');
        console.log('🔄 Questo processo scaricherà e installerà Java 25 automaticamente...\n');

        const result = await runner.runJar(jarPath, []);

        console.log(`📊 Risultato esecuzione con Java 25:`);
        console.log(`   Codice uscita: ${result.exitCode}`);
        if (result.stdout) {
            console.log(`   Output: ${result.stdout}`);
        }
        if (result.stderr) {
            console.log(`   Errori: ${result.stderr}`);
        }

        // 4. Verifica versione Java usata
        console.log('\n4️⃣ Verifica versione Java utilizzata...');
        const javaInfo = await runner.checkJavaVersion();
        console.log(`✅ Java utilizzato: ${javaInfo.version}`);
        console.log(`   Percorso: ${javaInfo.path}`);

        // 5. Confronto finale
        console.log('\n5️⃣ Confronto finale:');
        if (existingJava) {
            console.log(`   Java esistente: ${existingJava.version}`);
        } else {
            console.log(`   Java esistente: Non disponibile`);
        }
        console.log(`   Java forzato: ${javaInfo.version}`);
        console.log(`   📁 JRE scaricato in: ${runner.workdir}`);

        console.log('\n✅ Test Java 25 completato con successo!');
        console.log('🎉 Il package ha dimostrato flessibilità nel forzare versioni specifiche!');


        const check = await runJar('./test/helloworld-1.0.0-SNAPSHOT.jar', [], {
            onStdout: (text) => {
                console.log("STDOUT:" + text);
            },
            onStderr: (text) => {
                console.log("STDERR:" + text);
            },
        });
        console.log('Exit code:', check.exitCode);
        console.log('Output:', check.stdout);


    } catch (error) {
        console.error('\n❌ Errore durante il test Java 25:' + error.message, error);
        if (error.code) {
            console.error(`   Codice errore: ${error.code}`);
        }

        // Mostra suggerimenti per la risoluzione
        if (error.message.includes('No JRE assets found')) {
            console.error('\n💡 Suggerimenti:');
            console.error('   - Java 25 potrebbe non essere ancora disponibile');
            console.error('   - Prova con una versione precedente come 21, 23, o 24');
            console.error('   - Verifica la disponibilità su https://adoptium.net/');
        }

        process.exit(1);
    }
}

// Esegui il test
test().catch(console.error);