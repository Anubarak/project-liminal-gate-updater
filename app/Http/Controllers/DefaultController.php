<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DefaultController
{
    private string $gatePath;
    private string $gateUser;

    public function __construct()
    {
        $this->gatePath = config('app.gate_path');
        $this->gateUser = config('app.gate_user');
    }

    public function index()
    {
        $output = [];
        $returnVar = 0;
        $executed = false;

        exec('sudo systemctl is-active project-liminal-gate.service 2>&1', $statusOutput, $statusCode);

        $isRunning = (trim($statusOutput[0] ?? '') === 'active');

        return view('index', [
            'isRunning'    => $isRunning,
            'output'       => $output,
            'executed'     => $executed,
            'returnVar'    => $returnVar,
            'statusOutput' => $statusOutput,
            'statusCode'   => $statusCode,
            'stringOutput' => htmlspecialchars(implode("\n", $output))
        ]);
    }

    public function getStatus(): JsonResponse
    {
        exec('sudo systemctl status project-liminal-gate.service --no-pager 2>&1', $output, $returnVar);

        return new JsonResponse([
            'output'    => implode("\n", $output),
            'returnVar' => $returnVar,
            'isRunning' => $this->isRunning(),
        ]);
    }

    public function runUpdate(): JsonResponse
    {
        exec("sudo -u {$this->gateUser} {$this->gatePath}/update.sh 2>&1", $output, $returnVar);

        return new JsonResponse([
            'output'    => implode("\n", $output),
            'returnVar' => $returnVar,
            'isRunning' => $this->isRunning(),
        ]);
    }

    public function stopServer(): JsonResponse
    {
        exec('sudo systemctl stop project-liminal-gate.service 2>&1', $output, $returnVar);

        return new JsonResponse([
            'output'    => implode("\n", $output),
            'returnVar' => $returnVar,
            'isRunning' => $this->isRunning(),
        ]);
    }

    public function startServer(): JsonResponse
    {
        exec('sudo systemctl start project-liminal-gate.service 2>&1', $output, $returnVar);

        return new JsonResponse([
            'output'    => implode("\n", $output),
            'returnVar' => $returnVar,
            'isRunning' => $this->isRunning(),
        ]);
    }

    private function isRunning(): bool
    {
        exec('sudo systemctl is-active project-liminal-gate.service 2>&1', $statusOutput);

        return (trim($statusOutput[0] ?? '') === 'active');
    }

    public function editor()
    {
        // path
        $basePath = "{$this->gatePath}/user-data";
        $file = $basePath . '/bootstrap-state.json';
        $jsonContent = file_get_contents($file);
        $names = file_get_contents("$basePath/names.json");

        return view('editor', [
            'jsonContent' => $jsonContent,
            'names'       => $names,
        ]);
    }

    public function downloadSave()
    {
        // path
        $basePath = "{$this->gatePath}/user-data";
        $file = $basePath . '/bootstrap-state.json';

        return response()->download($file, 'bootstrap-state.json');
    }

    public function saveEditedSave(Request $request): JsonResponse
    {
        $json = $request->hasFile('json') 
            ? file_get_contents($request->file('json')->getRealPath())
            : $request->input('json');

        if (!$json) {
            return new JsonResponse([
                'success' => false,
                'message' => 'No JSON data provided'
            ], 400);
        }

        // Decompress if gzipped
        if (str_starts_with($json, "\x1f\x8b\x08")) {
            $json = gzdecode($json);
            if ($json === false) {
                return new JsonResponse([
                    'success' => false,
                    'message' => 'Failed to decompress gzipped data'
                ], 400);
            }
        }

        try{
            $path = "{$this->gatePath}/edited-save.json";
            $result = file_put_contents($path, $json);
        }catch (\Throwable $exception){
            return new JsonResponse([
                'success' => false,
                'message' => 'Failed to write file to ' . $path . ': ' . $exception->getMessage()
            ], 500);
        }

        if ($result === false) {
            return new JsonResponse([
                'success' => false,
                'message' => 'Failed to write file to ' . $path
            ], 500);
        }

        return new JsonResponse(['success' => true, 'message' => 'File saved successfully to ' . $path]);
    }

    public function validateSave(): JsonResponse
    {
        exec(
            "cd {$this->gatePath} && sudo -u {$this->gateUser} python3 -m liminal_gate.account_state validate {$this->gatePath}/edited-save.json 2>&1",
            $output,
            $returnVar
        );

        return new JsonResponse([
            'output'    => implode("\n", $output),
            'returnVar' => $returnVar,
            'isRunning' => $this->isRunning(),
        ]);
    }

    public function importSave(): JsonResponse
    {
        exec(
            "cd {$this->gatePath} && sudo -u {$this->gateUser} python3 -m liminal_gate.account_state apply {$this->gatePath}/user-data/bootstrap-state.json {$this->gatePath}/edited-save.json --yes 2>&1",
            $output,
            $returnVar
        );

        return new JsonResponse([
            'output'    => implode("\n", $output),
            'returnVar' => $returnVar,
            'isRunning' => $this->isRunning(),
        ]);
    }
}