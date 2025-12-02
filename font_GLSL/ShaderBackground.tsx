"use client";

import { useRef, useEffect } from "react";

export default function ShaderBackground() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const programRef = useRef<WebGLProgram | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const gl = canvas.getContext("webgl");
        if (!gl) {
            console.error("WebGL not supported");
            return;
        }

        // Resize canvas to full screen
        const resize = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        };
        resize();
        window.addEventListener("resize", resize);

        // ---------------------------
        // GLSL SHADER SOURCE
        // ---------------------------
        const fragmentShaderSource = `
        #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
        #else
        precision mediump float;
        #endif

        uniform vec2 resolution;
        uniform float time;

        float rand(vec2 co){
            return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453) * 100.0;
        }

        vec2 getblock(float res, vec2 loc) {
            return floor(loc / res) * res;
        }

        vec2 getVector(float res, vec2 loc) {
            float r = rand(getblock(res, loc)) * 100.0;
            return vec2(sin(r), cos(r));
        }

        float interpolate(float t) {
            return 6.0 * pow(t, 5.0) - 15.0 * pow(t, 4.0) + 10.0 * pow(t, 3.0);
        }

        float perlin(float res, vec2 loc) {
            vec2 localCoord = (getblock(res, loc + res) - loc) / res;

            vec2 vecTL = getVector(res, loc);
            vec2 vecTR = getVector(res, loc + vec2(res, 0.0));
            vec2 vecBL = getVector(res, loc + vec2(0.0, -res));
            vec2 vecBR = getVector(res, loc + vec2(res, -res));

            vec2 interp = vec2(interpolate(localCoord.x), interpolate(localCoord.y));
            localCoord = localCoord * 2.0 - 1.0;

            vec2 offsettl = vec2(1.0, -1.0);
            vec2 offsettr = vec2(-1.0, -1.0);
            vec2 offsetbl = vec2(1.0, 1.0);
            vec2 offsetbr = vec2(-1.0, 1.0);

            float dottl = (dot(vecTL, localCoord - offsettl) + 1.4) / 2.3;
            float dottr = (dot(vecTR, localCoord - offsettr) + 1.4) / 2.3;
            float dotbl = (dot(vecBL, localCoord - offsetbl) + 1.4) / 2.3;
            float dotbr = (dot(vecBR, localCoord - offsetbr) + 1.4) / 2.3;

            float horizTop = interp.x * dottl + (1.0 - interp.x) * dottr;
            float horizBottom = interp.x * dotbl + (1.0 - interp.x) * dotbr;
            float vertical = interp.y * horizBottom + (1.0 - interp.y) * horizTop;

            return vertical / 1.1;
        }

        void main() {
            float res = 100.0;
            float moveAmount = 1000.0;
            float moveSpeed = 35.0;

            float shiftX = perlin(moveSpeed, vec2(time)) * moveAmount;
            float shiftY = perlin(moveSpeed, vec2(time + 500.0)) * moveAmount;

            float p1 = perlin(res, gl_FragCoord.xy + vec2(shiftX, shiftY));
            float p2 = perlin(res, 4.0 * (gl_FragCoord.xy + vec2(shiftX, shiftY))) / 16.0;

            float value = p1 + p2;

            gl_FragColor = vec4(vec3(mod(value * 10.0, 1.0) / 12.0), 1.0);
        }
        `;

        const vertexShaderSource = `
        attribute vec4 position;
        void main() {
            gl_Position = position;
        }
        `;

        // ---------------------------
        // SHADER CREATION
        // ---------------------------
        function compileShader(source: string, type: number) {
            const shader = gl.createShader(type)!;
            gl.shaderSource(shader, source);
            gl.compileShader(shader);

            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                console.error("SHADER ERROR:", gl.getShaderInfoLog(shader));
            }
            return shader;
        }

        const vs = compileShader(vertexShaderSource, gl.VERTEX_SHADER);
        const fs = compileShader(fragmentShaderSource, gl.FRAGMENT_SHADER);

        const program = gl.createProgram()!;
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);
        gl.useProgram(program);

        programRef.current = program;

        // Fullscreen quad
        const buffer = gl.createBuffer()!;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([
                -1, -1,
                1, -1,
                -1,  1,
                1,  1,
            ]),
            gl.STATIC_DRAW
        );

        const position = gl.getAttribLocation(program, "position");
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

        const resolutionUniform = gl.getUniformLocation(program, "resolution");
        const timeUniform = gl.getUniformLocation(program, "time");

        let startTime = performance.now();

        // ---------------------------
        // ANIMATION LOOP
        // ---------------------------
        const render = () => {
            const t = (performance.now() - startTime) * 0.001;

            gl.uniform2f(resolutionUniform, canvas.width, canvas.height);
            gl.uniform1f(timeUniform, t);

            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

            requestAnimationFrame(render);
        };

        render();

        return () => window.removeEventListener("resize", resize);
    }, []);

    return (
        <canvas
            ref={canvasRef}
            style={{
                position: "fixed",
                inset: 0,
                width: "100%",
                height: "100%",
                zIndex: -1,
            }}
        />
    );
}
