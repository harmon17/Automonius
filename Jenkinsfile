pipeline {
    agent any

    tools {
        jdk 'JDK-17'
        maven 'Maven-3'
    }

    environment {
        MAVEN_OPTS = '-Xmx1024m'
    }

    stages {
        stage('Build & Package') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'mvn -B clean package'
                    } else {
                        bat 'mvn -B clean package'
                    }
                }
            }
        }

        stage('Headless Smoke Test') {
            steps {
                script {
                    if (isUnix()) {
                        sh '''
                            cd Dist/release
                            chmod +x Run.command
                            ./Run.command -run -dont_launch_report -standalone_report -project_location "Projects/WebserviceDemoProject" -scenario "Rest" -testcase "GET" -browser "No Browser"
                            ./Run.command -run -dont_launch_report -standalone_report -project_location "Projects/RestfulBookerE2E" -scenario "EndToEndTests" -testcase "ContactUsE2E" -browser "Chrome Headless"
                        '''
                    } else {
                        bat '''
                            cd Dist\\release
                            call Run.bat -run -dont_launch_report -standalone_report -project_location "Projects\\WebserviceDemoProject" -scenario "Rest" -testcase "GET" -browser "No Browser"
                            if errorlevel 1 exit /b %errorlevel%
                            call Run.bat -run -dont_launch_report -standalone_report -project_location "Projects\\RestfulBookerE2E" -scenario "EndToEndTests" -testcase "ContactUsE2E" -browser "Chrome Headless"
                        '''
                    }
                }
            }
        }
    }

    post {
        always {
            archiveArtifacts artifacts: 'Dist/target/autotest-*-setup.zip, Dist/release/Projects/**/Results/**', allowEmptyArchive: true
        }
    }
}
