FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build
COPY pom.xml .
COPY src ./src
RUN mvn -B -ntp -DskipTests package

FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
COPY --from=build /build/target/wander-server-0.1.0.jar /app/wander.jar
RUN mkdir -p /app/data && chown 10001:10001 /app/data
USER 10001:10001
ENV SPRING_PROFILES_ACTIVE=railway
CMD ["java", "-Xms32m", "-Xmx256m", "-XX:ActiveProcessorCount=1", "-jar", "/app/wander.jar"]
