// Referensi job Jenkins `idrive` (production, branch main). Job aktif memakai "Pipeline script" dengan isi yang sama.
pipeline {
    agent any
    options {
        disableConcurrentBuilds()
        timeout(time: 45, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }
    stages {
        stage('Deploy') {
            steps {
                // Script ada di server: /home/KAWALI/infra/jenkins/pipelines/deploy-idrive.sh
                sh 'bash /home/KAWALI/infra/jenkins/pipelines/deploy-idrive.sh production'
            }
        }
    }
}
