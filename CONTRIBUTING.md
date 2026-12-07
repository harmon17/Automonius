# Contributing to AutoTest

These are just guidelines, not rules. Use your best judgment. Please feel free to propose changes to this document in a pull request.

## Code of Conduct

This project adheres to the Contributor Covenant [code of conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code. Please report unacceptable behavior via the repository's issue tracker or maintainer contact.

## Communication

Please use GitHub Issues and Discussions in this repository for questions, bug reports, and feature proposals.

## How Can I Contribute?

### Reporting Bugs

* Please go through the Help section to see if the problem is already addressed. Most common problems are already addressed in Troubleshooting and FAQs sections.

* Perform a cursory search to see if the problem has already been reported. If it has, add a comment to the existing issue instead of opening a new one.

* Use a clear and descriptive title for the issue to identify the problem.

* Describe your environment - OS Version, Java version, Browsers used and their versions etc.

* Describe the behavior you observed after following the steps and point out what exactly is the problem with that behavior.

* Do check if it is an issue with the third party libraries used. For example Web-Execution and Element Finding issues could be mostly related to Selenium. We will not be able to support issues related to third party libraries.

* If the issues are related to execution attach the `console.txt` and reports if possible.

* If you are facing any issue with the UI attach screenshots and `log.txt` present in the installation location.

* Please report Addon/Extension related issues to their respective Github Repos.


### Suggesting Enhancements

* Perform a cursory search to see if the enhancement has already been suggested. If it has, add a comment to the existing issue instead of opening a new one.

* Use a clear and descriptive title for the issue to identify the suggestion

* Explain why this enhancement would be useful to most AutoTest users and isn't something that can or should be implemented as a community package

### Code Contribution

[JDK 17](https://adoptium.net/)

[Maven 3.6](http://maven.apache.org/download.cgi) or greater

Any Java IDE of your choice. We have used [Netbeans](https://netbeans.org/downloads/) for development as editing Swing Layout is easier

Setup the dependencies 

``` bash
mvn clean install
```

The Release will be created in `Dist` folder. You can test using the files inside `Dist/release` folder.

If you want to debug/run from source code. You have to run the IDE project.

``` bash
cd IDE
mvn exec:exec
```

### Submiting Changes

Always write a clear log message for your commits. One-line messages are fine for small changes, but bigger changes should look like this:

```
$ git commit -m "A brief summary of the commit
> 
> A paragraph describing what changed and its impact."
```

### Help / Documentation Contribution

Documentation sources can be edited directly in this repository (`README.md`, `Resources/Installation.md`, and `docs/` if configured).
